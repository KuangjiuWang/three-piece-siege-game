# Contribution Statement

Three-Piece Siege is presented here as a verifiable computational case study, not as a new
general theory of safety games. The repository contributes:

- a deterministic TypeScript implementation of the supplied 4x4 game rules;
- regression tests for movement, capture choices, material loss, and immobility;
- a playable React interface and a Tauri desktop packaging path; and
- a locked dependency set plus a clean-room implementation check.

The accompanying paper's stronger claim is a certificate-based non-loss proof for the
history-sensitive game. That claim requires a separately versioned proof artifact containing
the solver and verifier sources, `safe6.bin`, `sigma.bin`, `values.bin`, a reproduction script,
the exact compiler/runtime/OS versions, SHA-256 digests, and an independent reproduction
record. None of those proof artifacts should be inferred from this game UI repository alone.
