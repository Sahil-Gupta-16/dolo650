export function createPeer(id: string) {
  return {
    id,
    connected: false,
  };
}

export function connectPeers(peerA: { id: string }, peerB: { id: string }) {
  return {
    connection: `${peerA.id}<->${peerB.id}`,
    established: true,
  };
}
