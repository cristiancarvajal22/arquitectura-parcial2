# Quantum computing module

[Español](../es/CUANTICA.md) · [Qiskit script](../../quantum/bell_state.py)

Our simulator models an 8-bit **classical** computer with a von Neumann architecture. This module explains what changes in a **quantum** computer, what its hardware looks like and how to program the entangled Bell state with Qiskit.

## 1. From bit to qubit

A classical **bit** is 0 or 1. A **qubit** is a two-dimensional state vector:

$$|\psi\rangle = \alpha|0\rangle + \beta|1\rangle, \qquad |\alpha|^2 + |\beta|^2 = 1$$

- α and β are **amplitudes** (complex numbers).
- |α|² is the probability of measuring 0 and |β|² the probability of measuring 1.
- The basis states are |0⟩ = (1, 0)ᵀ and |1⟩ = (0, 1)ᵀ.

### Bloch sphere
Up to a global phase, every single-qubit state can be written with two angles:

$$|\psi\rangle = \cos\tfrac{\theta}{2}|0\rangle + e^{i\varphi}\sin\tfrac{\theta}{2}|1\rangle$$

Each state is a point on a sphere of radius 1: the north pole is |0⟩, the south pole is |1⟩ and the equator holds the equal-probability superpositions, such as |+⟩ = (|0⟩ + |1⟩)/√2.

## 2. Superposition and 2ⁿ states

A register of **n classical bits** holds **one** value out of 2ⁿ. A register of **n qubits** is described by **2ⁿ amplitudes at once**:

$$|\psi\rangle = \sum_{x=0}^{2^n-1} c_x |x\rangle, \qquad \sum_x |c_x|^2 = 1$$

Two qubits have 4 amplitudes (|00⟩, |01⟩, |10⟩, |11⟩); 8 qubits, the width of our CPU, would have 256. A measurement, however, returns only **one** outcome.

## 3. Quantum gates

A gate is a **unitary** matrix U (U†U = I), so every gate is **reversible**: unlike AND or OR in our ALU, no information is ever lost.

| Gate | Matrix | Effect |
|---|---|---|
| **Pauli-X** | $\begin{pmatrix}0&1\\1&0\end{pmatrix}$ | Flips the qubit: \|0⟩ ↔ \|1⟩ (the quantum NOT) |
| **Hadamard H** | $\frac{1}{\sqrt2}\begin{pmatrix}1&1\\1&-1\end{pmatrix}$ | \|0⟩ → (\|0⟩+\|1⟩)/√2: creates superposition |
| **Phase S** | $\begin{pmatrix}1&0\\0&i\end{pmatrix}$ | Rotates the phase of \|1⟩ by 90° |
| **Phase T** | $\begin{pmatrix}1&0\\0&e^{i\pi/4}\end{pmatrix}$ | Rotates the phase of \|1⟩ by 45° |
| **CNOT** | $\begin{pmatrix}1&0&0&0\\0&1&0&0\\0&0&0&1\\0&0&1&0\end{pmatrix}$ | Flips the target qubit only if the control is 1 |

## 4. Entanglement: the Bell state |Φ⁺⟩

Two qubits are **entangled** when their state cannot be written as the product of two individual states. Measuring one determines the outcome of the other.

### Step-by-step calculation
We write states as |q₀ q₁⟩ and start from |00⟩:

1. **H on q₀:**
   $$(H\otimes I)|00\rangle = \tfrac{1}{\sqrt2}\big(|00\rangle + |10\rangle\big)$$
2. **CNOT (control q₀, target q₁):** |00⟩ is unchanged and |10⟩ becomes |11⟩:
   $$\text{CNOT}\,\tfrac{1}{\sqrt2}\big(|00\rangle + |10\rangle\big) = \tfrac{1}{\sqrt2}\big(|00\rangle + |11\rangle\big) = |\Phi^+\rangle$$
3. **Probabilities:**
   $$P(00) = \left|\tfrac{1}{\sqrt2}\right|^2 = \tfrac12, \quad P(11) = \tfrac12, \quad P(01) = P(10) = 0$$

### Why it is entangled
If |Φ⁺⟩ were a product (a|0⟩ + b|1⟩) ⊗ (c|0⟩ + d|1⟩), we would need ac = 1/√2, bd = 1/√2 and ad = bc = 0. But ad = 0 forces a = 0 or d = 0, which contradicts ac ≠ 0 or bd ≠ 0. No such product exists: the qubits have no individual states of their own.

### The four Bell states
| State | Expression |
|---|---|
| \|Φ⁺⟩ | (\|00⟩ + \|11⟩)/√2 |
| \|Φ⁻⟩ | (\|00⟩ − \|11⟩)/√2 |
| \|Ψ⁺⟩ | (\|01⟩ + \|10⟩)/√2 |
| \|Ψ⁻⟩ | (\|01⟩ − \|10⟩)/√2 |

## 5. Measurement

Measurement is **destructive and probabilistic** (Born rule): the state collapses to one basis state with probability |amplitude|², and the superposition is lost. That is why a quantum program runs many times (**shots**) and the **histogram** of outcomes is analysed.

## 6. Our circuit in Qiskit

Full code: [`quantum/bell_state.py`](../../quantum/bell_state.py).

```python
qc = QuantumCircuit(2, 2)
qc.h(0)                      # superposition on q0
qc.cx(0, 1)                  # CNOT: entangles q1 with q0
qc.barrier()
qc.measure([0, 1], [0, 1])
counts = AerSimulator().run(qc, shots=1024).result().get_counts()
```

![Bell circuit](../../quantum/img/bell_circuito.png)

Result of `python quantum/bell_state.py --seed 7`:

| Outcome | Count | Percentage | Theory |
|---|---|---|---|
| 00 | 503 | 49.1 % | 50 % |
| 01 | 0 | 0 % | 0 % |
| 10 | 0 | 0 % | 0 % |
| 11 | 521 | 50.9 % | 50 % |

![Histogram of 1024 shots](../../quantum/img/bell_histograma.png)

**Analysis.** Only 00 and 11 appear: the two qubits **always agree**, which is the signature of entanglement. The counts are not exactly 512 and 512 because each shot is random; the expected deviation is √(1024 · 0.5 · 0.5) = 16 outcomes, and 503/521 is within that margin. The script also prints the amplitudes before measurement: +0.7071 = 1/√2 for |00⟩ and |11⟩.

> **Bit order in Qiskit:** Qiskit prints outcomes as `q1 q0` (qubit 0 on the right). Since |Φ⁺⟩ is symmetric, the outcomes 00 and 11 read the same in either order.

## 7. Quantum hardware

### Qubit technologies
| | Superconducting (transmons) | Trapped ions |
|---|---|---|
| Physical qubit | Superconducting circuit with a Josephson junction | Ion held by electromagnetic fields |
| Temperature | ~10–15 mK (dilution refrigerator) | Ultra-high vacuum; laser-cooled ions |
| Control | Microwave pulses | Laser pulses |
| Gate speed | Fast (tens of ns, approx.) | Slow (µs to ms, approx.) |
| Coherence | Short (around 100 µs) | Long (seconds or more) |
| Examples | IBM, Google | IonQ, Quantinuum |

### Coherence: T₁ and T₂
- **T₁ (relaxation):** time for |1⟩ to decay spontaneously to |0⟩ by losing energy to the environment.
- **T₂ (dephasing):** time for the relative phase between |0⟩ and |1⟩ to be lost, i.e. the superposition. Always T₂ ≤ 2T₁.
- **Decoherence:** the environment (heat, electromagnetic noise, vibration) "measures" the qubit unintentionally. The whole computation must finish before T₂.

### Cryogenics
Transmons must be kept at about **10–15 millikelvin**, colder than outer space (~2.7 K). A **dilution refrigerator** uses a helium-3/helium-4 mixture in several stages (~50 K, ~4 K, ~1 K, ~100 mK and the final mK stage). The cold removes the thermal agitation that would destroy coherence, and lets the circuit become superconducting.

### Hybrid CPU + QPU architecture
```mermaid
flowchart LR
    CPU["Classical host CPU<br/>(von Neumann)"] --> CTRL["Control electronics<br/>generate pulses"]
    CTRL -->|"microwaves"| QPU["Cryogenic QPU<br/>~10-15 mK"]
    QPU -->|"readout signal"| RO["Readout and digitisation"]
    RO --> CPU
```

1. The **classical CPU** compiles the circuit and translates it into pulses.
2. The **control electronics**, at room temperature, generate the microwave pulses.
3. The **QPU**, inside the refrigerator, applies the gates.
4. The **readout** is digitised and returned to the CPU, which builds the histogram.

The QPU does **not replace** the CPU: it is an **accelerator** orchestrated by the classical computer, much like a GPU today.

### Comparison with our von Neumann simulator
| | Our 8-bit CPU | Quantum computer |
|---|---|---|
| Unit of information | Bit (0 or 1) | Qubit (α\|0⟩ + β\|1⟩) |
| State of an n-unit register | 1 value out of 2ⁿ | 2ⁿ amplitudes at once |
| Operations | ALU: ADD, AND, NOT... (AND and OR lose information) | Unitary gates, always reversible |
| Reading | Does not change the register | Destructive: collapses the state |
| Result | Deterministic | Probabilistic, needs many shots |
| Memory | RAM, cache and virtual memory | States cannot be copied (no-cloning theorem) |
| Environment | Room temperature | Cryogenic, ~10-15 mK |
| Role | Runs the whole program | Accelerator controlled by a classical CPU |

## 8. Review questions
1. What is the difference between a bit and a qubit?
2. Why does the H gate create superposition and the CNOT gate create entanglement?
3. Why doesn't the histogram show exactly 512 and 512?
4. What do T₁ and T₂ measure?
5. Why does the QPU need a classical CPU?
