// Browser-only WebRTC mesh for a workspace room.
//
// Topology: every participant holds one RTCPeerConnection to every other. For
// each pair, the session with the lexicographically smaller id is the
// *initiator* and sends the offer; the other only ever answers. That rule is
// deterministic on both sides, so there is no offer glare to resolve.
//
// Both sides open an audio and a video transceiver (sendrecv) up front, even
// with the camera or mic off. Turning a device on or off later is then a
// `replaceTrack` — no renegotiation round-trip through the server.
//
// Each connection carries a random `nonce`. A peer that restarts its connection
// sends a new nonce, which tells the other side to drop the old one rather than
// apply a fresh offer to a dead session.

export type OutgoingSignal = {
  to: string;
  kind: "offer" | "answer" | "candidate";
  payload: unknown;
};

export type IncomingSignal = {
  id: number;
  from: string;
  kind: "offer" | "answer" | "candidate";
  payload: unknown;
};

type SdpPayload = { nonce: string; sdp: RTCSessionDescriptionInit };
type CandidatePayload = { nonce: string; candidate: RTCIceCandidateInit };

type Peer = {
  id: string;
  pc: RTCPeerConnection;
  nonce: string;
  initiator: boolean;
  stream: MediaStream;
  pending: RTCIceCandidateInit[];
};

export type PeerMedia = { stream: MediaStream; state: RTCPeerConnectionState };

export class Mesh {
  private peers = new Map<string, Peer>();
  private outbox: OutgoingSignal[] = [];
  /** Candidates that arrived before the offer they belong to. */
  private early = new Map<string, CandidatePayload[]>();
  private closed = false;

  constructor(
    private readonly selfId: string,
    private readonly iceServers: RTCIceServer[],
    private readonly getTrack: (kind: "audio" | "video") => MediaStreamTrack | null,
    private readonly onChange: () => void,
  ) {}

  /** Snapshot for rendering. */
  media(): Map<string, PeerMedia> {
    const out = new Map<string, PeerMedia>();
    for (const [id, p] of this.peers) out.set(id, { stream: p.stream, state: p.pc.connectionState });
    return out;
  }

  /** True while any connection is still being set up — the room polls faster. */
  isNegotiating(): boolean {
    if (this.outbox.length > 0) return true;
    for (const p of this.peers.values()) {
      const s = p.pc.connectionState;
      if (s === "new" || s === "connecting") return true;
    }
    return false;
  }

  drain(): OutgoingSignal[] {
    const out = this.outbox;
    this.outbox = [];
    return out;
  }

  /** Put signals back after a failed send, ahead of anything newer. */
  requeue(signals: OutgoingSignal[]) {
    this.outbox = [...signals, ...this.outbox];
  }

  /** Align connections with the server's list of who is in the room. */
  reconcile(peerIds: string[]) {
    if (this.closed) return;
    const live = new Set(peerIds);
    for (const id of [...this.peers.keys()]) {
      if (!live.has(id)) this.drop(id);
    }
    for (const id of peerIds) {
      if (!this.peers.has(id) && this.selfId < id) void this.connect(id);
    }
  }

  async handle(signal: IncomingSignal) {
    if (this.closed) return;
    try {
      if (signal.kind === "offer") await this.onOffer(signal.from, signal.payload as SdpPayload);
      else if (signal.kind === "answer") await this.onAnswer(signal.from, signal.payload as SdpPayload);
      else await this.onCandidate(signal.from, signal.payload as CandidatePayload);
    } catch (err) {
      // One bad signal must not take down the room; the connection will fail
      // and the initiator will retry on the next reconcile.
      console.warn("[workspace] signal failed", signal.kind, err);
    }
  }

  /** Swap a local device in or out on every connection. */
  async setTrack(kind: "audio" | "video", track: MediaStreamTrack | null) {
    await Promise.all(
      [...this.peers.values()].map(async (p) => {
        const t = p.pc.getTransceivers().find((x) => x.receiver.track.kind === kind);
        if (t) await t.sender.replaceTrack(track).catch(() => {});
      }),
    );
  }

  close() {
    this.closed = true;
    for (const id of [...this.peers.keys()]) this.drop(id, false);
    this.onChange();
  }

  // -------------------------------------------------------------------------

  private create(id: string, nonce: string, initiator: boolean): Peer {
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const peer: Peer = { id, pc, nonce, initiator, stream: new MediaStream(), pending: [] };

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.outbox.push({ to: id, kind: "candidate", payload: { nonce, candidate: e.candidate.toJSON() } });
      }
    };
    pc.ontrack = (e) => {
      peer.stream.addTrack(e.track);
      this.onChange();
    };
    pc.onconnectionstatechange = () => {
      // "failed" is terminal. Dropping it lets the initiator rebuild on the next
      // reconcile; "disconnected" often heals by itself, so leave it alone.
      if (pc.connectionState === "failed" && this.peers.get(id) === peer) this.drop(id);
      this.onChange();
    };

    this.peers.set(id, peer);
    this.onChange();
    return peer;
  }

  private async connect(id: string) {
    const peer = this.create(id, crypto.randomUUID(), true);
    const { pc } = peer;
    for (const kind of ["audio", "video"] as const) {
      const track = this.getTrack(kind);
      pc.addTransceiver(track ?? kind, { direction: "sendrecv" });
    }
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    if (this.peers.get(id) !== peer) return; // dropped while we awaited
    this.outbox.push({ to: id, kind: "offer", payload: { nonce: peer.nonce, sdp: pc.localDescription!.toJSON() } });
  }

  private async onOffer(from: string, { nonce, sdp }: SdpPayload) {
    const existing = this.peers.get(from);
    if (existing && existing.nonce !== nonce) this.drop(from, false);

    const peer = this.peers.get(from) ?? this.create(from, nonce, false);
    const { pc } = peer;
    await pc.setRemoteDescription(sdp);

    for (const t of pc.getTransceivers()) {
      const kind = t.receiver.track.kind as "audio" | "video";
      await t.sender.replaceTrack(this.getTrack(kind));
      t.direction = "sendrecv";
    }

    await this.flush(peer, from);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    this.outbox.push({ to: from, kind: "answer", payload: { nonce, sdp: pc.localDescription!.toJSON() } });
  }

  private async onAnswer(from: string, { nonce, sdp }: SdpPayload) {
    const peer = this.peers.get(from);
    if (!peer || peer.nonce !== nonce || peer.pc.signalingState !== "have-local-offer") return;
    await peer.pc.setRemoteDescription(sdp);
    await this.flush(peer, from);
  }

  private async onCandidate(from: string, payload: CandidatePayload) {
    const peer = this.peers.get(from);
    if (!peer || peer.nonce !== payload.nonce) {
      const list = this.early.get(from) ?? [];
      list.push(payload);
      this.early.set(from, list.slice(-50));
      return;
    }
    if (!peer.pc.remoteDescription) {
      peer.pending.push(payload.candidate);
      return;
    }
    await peer.pc.addIceCandidate(payload.candidate).catch(() => {});
  }

  private async flush(peer: Peer, from: string) {
    const early = (this.early.get(from) ?? []).filter((c) => c.nonce === peer.nonce).map((c) => c.candidate);
    this.early.delete(from);
    const all = [...peer.pending, ...early];
    peer.pending = [];
    for (const c of all) await peer.pc.addIceCandidate(c).catch(() => {});
  }

  private drop(id: string, notify = true) {
    const peer = this.peers.get(id);
    if (!peer) return;
    peer.pc.onicecandidate = null;
    peer.pc.ontrack = null;
    peer.pc.onconnectionstatechange = null;
    peer.pc.close();
    this.peers.delete(id);
    if (notify) this.onChange();
  }
}
