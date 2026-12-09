# Contract examples

[Español](../examples/core/README.md)

These JSON fixtures model a proposed reset state and a 9-bit virtual-address transfer.

- [Reset state](../examples/core/reset.snapshot.json) contains the complete proposed state.
- [Before PC to MAR](../examples/core/pc-to-mar.before.json) sets PC to 300 and MAR to 0.
- [Transfer event](../examples/core/pc-to-mar.event.json) records En_PC, Ld_MAR and Clock on the virtual address bus.
- [After PC to MAR](../examples/core/pc-to-mar.after.json) sets MAR to 300 and advances the revision.

The value 300 exposes an accidental 8-bit truncation to 44. This example has no physical address or memory access. The other segments are High-Z. Use the [integrated architecture](ARCHITECTURE_ISA.md) for current runtime behavior and the [integration guide](INTEGRATION.md) for the actual engine.
