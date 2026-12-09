"""Estado de Bell |Phi+> = (|00> + |11>) / sqrt(2) con Qiskit.

Modulo cuantico del examen final (SIS-131, Los Anunakis).

Pasos:
  1. Circuito de 2 qubits y 2 bits clasicos.
  2. Hadamard (H) en el qubit 0: superposicion (|0> + |1>) / sqrt(2).
  3. CNOT con control en q0 y objetivo en q1: entrelazamiento.
  4. Medicion de ambos qubits y simulacion de 1024 shots en AerSimulator.

Uso:
  python quantum/bell_state.py            # resultado aleatorio
  python quantum/bell_state.py --seed 7   # resultado reproducible
"""

import argparse
from pathlib import Path

from qiskit import QuantumCircuit
from qiskit.quantum_info import Statevector
from qiskit.visualization import plot_histogram
from qiskit_aer import AerSimulator

SHOTS = 1024
OUTPUT_DIR = Path(__file__).resolve().parent / "img"


def build_bell_circuit(measure=True):
    """Devuelve el circuito que prepara el estado de Bell |Phi+>."""
    qc = QuantumCircuit(2, 2, name="Bell |Phi+>")
    qc.h(0)        # q0: |0> -> (|0> + |1>) / sqrt(2)
    qc.cx(0, 1)    # si q0 = 1, invierte q1 -> (|00> + |11>) / sqrt(2)
    if measure:
        qc.barrier()
        qc.measure([0, 1], [0, 1])
    return qc


def show_amplitudes():
    """Imprime las amplitudes del estado justo antes de medir."""
    state = Statevector.from_instruction(build_bell_circuit(measure=False))
    print("Amplitudes antes de medir (orden de Qiskit: q1 q0):")
    for basis, amplitude in state.to_dict().items():
        probability = abs(amplitude) ** 2
        print(f"  |{basis}>: {amplitude.real:+.4f}  -> P = {probability:.2%}")


def run(shots=SHOTS, seed=None):
    """Simula el circuito y devuelve el conteo de resultados."""
    qc = build_bell_circuit()
    simulator = AerSimulator(seed_simulator=seed)
    result = simulator.run(qc, shots=shots).result()
    return qc, result.get_counts()


def save_figures(qc, counts):
    """Guarda el dibujo del circuito y el histograma como imagenes PNG."""
    OUTPUT_DIR.mkdir(exist_ok=True)
    circuit_png = OUTPUT_DIR / "bell_circuito.png"
    histogram_png = OUTPUT_DIR / "bell_histograma.png"
    qc.draw("mpl").savefig(circuit_png, dpi=150, bbox_inches="tight")
    plot_histogram(counts, title=f"Estado de Bell |Phi+> - {SHOTS} shots").savefig(
        histogram_png, dpi=150, bbox_inches="tight"
    )
    return circuit_png, histogram_png


def main():
    parser = argparse.ArgumentParser(description="Estado de Bell con Qiskit")
    parser.add_argument("--seed", type=int, default=None, help="semilla del simulador")
    parser.add_argument("--no-images", action="store_true", help="no guardar imagenes")
    args = parser.parse_args()

    show_amplitudes()
    qc, counts = run(seed=args.seed)

    print("\nCircuito:")
    print(qc.draw("text"))

    print(f"\nResultados de {SHOTS} shots:")
    for outcome in ("00", "01", "10", "11"):
        n = counts.get(outcome, 0)
        print(f"  {outcome}: {n:4d}  ({n / SHOTS:.1%})")

    if not args.no_images:
        for path in save_figures(qc, counts):
            print(f"Imagen guardada: {path}")


if __name__ == "__main__":
    main()
