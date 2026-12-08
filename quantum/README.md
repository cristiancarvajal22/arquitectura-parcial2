# Módulo cuántico · Estado de Bell / Quantum module · Bell state

Script en Python con Qiskit que prepara el estado entrelazado de Bell
|Φ⁺⟩ = (|00⟩ + |11⟩)/√2 y lo simula 1024 veces en AerSimulator.
*Python script that prepares the entangled Bell state and simulates it 1024 times on AerSimulator.*

## Ejecutar / Run

```sh
python -m pip install -r quantum/requirements.txt
python quantum/bell_state.py            # aleatorio / random
python quantum/bell_state.py --seed 7   # reproducible
```

## Resultado / Result (`--seed 7`)

| Resultado | Veces | % |
|---|---|---|
| 00 | 503 | 49.1 % |
| 01 | 0 | 0 % |
| 10 | 0 | 0 % |
| 11 | 521 | 50.9 % |

![Circuito / Circuit](img/bell_circuito.png)

![Histograma / Histogram](img/bell_histograma.png)

Teoría completa / Full theory: [Español](../docs/es/CUANTICA.md) · [English](../docs/en/QUANTUM.md)
