# Módulo de computación cuántica

[English](../en/QUANTUM.md) · [Script de Qiskit](../../quantum/bell_state.py)

Nuestro simulador modela un computador **clásico** de 8 bits con arquitectura von Neumann. Este módulo explica qué cambia en un computador **cuántico**, cómo es su hardware y cómo se programa el estado entrelazado de Bell con Qiskit.

## 1. Del bit al qubit

Un **bit** clásico vale 0 o 1. Un **qubit** es un vector de estado de dos dimensiones:

$$|\psi\rangle = \alpha|0\rangle + \beta|1\rangle, \qquad |\alpha|^2 + |\beta|^2 = 1$$

- α y β son **amplitudes** (números complejos).
- |α|² es la probabilidad de medir 0 y |β|² la de medir 1.
- Las bases son |0⟩ = (1, 0)ᵀ y |1⟩ = (0, 1)ᵀ.

### Esfera de Bloch
Salvo una fase global, todo estado de un qubit se escribe con dos ángulos:

$$|\psi\rangle = \cos\tfrac{\theta}{2}|0\rangle + e^{i\varphi}\sin\tfrac{\theta}{2}|1\rangle$$

Cada estado es un punto sobre una esfera de radio 1: el polo norte es |0⟩, el polo sur es |1⟩ y el ecuador contiene las superposiciones de igual probabilidad, como |+⟩ = (|0⟩ + |1⟩)/√2.

## 2. Superposición y 2ⁿ estados

Un registro de **n bits** clásicos guarda **un** valor entre 2ⁿ posibles. Un registro de **n qubits** está descrito por **2ⁿ amplitudes a la vez**:

$$|\psi\rangle = \sum_{x=0}^{2^n-1} c_x |x\rangle, \qquad \sum_x |c_x|^2 = 1$$

Con 2 qubits hay 4 amplitudes (|00⟩, |01⟩, |10⟩, |11⟩); con 8 qubits, como el ancho de nuestro CPU, serían 256. Al medir, sin embargo, solo se obtiene **un** resultado.

## 3. Compuertas cuánticas

Una compuerta es una matriz **unitaria** U (U†U = I). Por eso toda compuerta es **reversible**: a diferencia de AND u OR en nuestra ALU, nunca se pierde información.

| Compuerta | Matriz | Efecto |
|---|---|---|
| **Pauli-X** | $\begin{pmatrix}0&1\\1&0\end{pmatrix}$ | Invierte el qubit: \|0⟩ ↔ \|1⟩ (el NOT cuántico) |
| **Hadamard H** | $\frac{1}{\sqrt2}\begin{pmatrix}1&1\\1&-1\end{pmatrix}$ | \|0⟩ → (\|0⟩+\|1⟩)/√2: crea superposición |
| **Fase S** | $\begin{pmatrix}1&0\\0&i\end{pmatrix}$ | Gira la fase de \|1⟩ en 90° |
| **Fase T** | $\begin{pmatrix}1&0\\0&e^{i\pi/4}\end{pmatrix}$ | Gira la fase de \|1⟩ en 45° |
| **CNOT** | $\begin{pmatrix}1&0&0&0\\0&1&0&0\\0&0&0&1\\0&0&1&0\end{pmatrix}$ | Invierte el qubit objetivo solo si el control vale 1 |

## 4. Entrelazamiento: el estado de Bell |Φ⁺⟩

Dos qubits están **entrelazados** cuando su estado no se puede escribir como el producto de dos estados individuales. Medir uno determina el resultado del otro.

### Cálculo paso a paso
Escribimos los estados como |q₀ q₁⟩ y empezamos en |00⟩:

1. **H en q₀:**
   $$(H\otimes I)|00\rangle = \tfrac{1}{\sqrt2}\big(|00\rangle + |10\rangle\big)$$
2. **CNOT (control q₀, objetivo q₁):** |00⟩ queda igual y |10⟩ pasa a |11⟩:
   $$\text{CNOT}\,\tfrac{1}{\sqrt2}\big(|00\rangle + |10\rangle\big) = \tfrac{1}{\sqrt2}\big(|00\rangle + |11\rangle\big) = |\Phi^+\rangle$$
3. **Probabilidades:**
   $$P(00) = \left|\tfrac{1}{\sqrt2}\right|^2 = \tfrac12, \quad P(11) = \tfrac12, \quad P(01) = P(10) = 0$$

### Por qué es entrelazado
Si |Φ⁺⟩ fuera un producto (a|0⟩ + b|1⟩) ⊗ (c|0⟩ + d|1⟩), tendríamos ac = 1/√2, bd = 1/√2 y ad = bc = 0. Pero ad = 0 obliga a que a = 0 o d = 0, lo que contradice ac ≠ 0 o bd ≠ 0. No existe tal producto: los qubits no tienen estados propios por separado.

### Los cuatro estados de Bell
| Estado | Expresión |
|---|---|
| \|Φ⁺⟩ | (\|00⟩ + \|11⟩)/√2 |
| \|Φ⁻⟩ | (\|00⟩ − \|11⟩)/√2 |
| \|Ψ⁺⟩ | (\|01⟩ + \|10⟩)/√2 |
| \|Ψ⁻⟩ | (\|01⟩ − \|10⟩)/√2 |

## 5. Medición

La medición es **destructiva y probabilística** (regla de Born): el estado colapsa a una de las bases con probabilidad |amplitud|², y la superposición se pierde. Por eso un programa cuántico se ejecuta muchas veces (**shots**) y se analiza el **histograma** de resultados.

## 6. Nuestro circuito en Qiskit

Código completo: [`quantum/bell_state.py`](../../quantum/bell_state.py).

```python
qc = QuantumCircuit(2, 2)
qc.h(0)                      # superposición en q0
qc.cx(0, 1)                  # CNOT: entrelaza q1 con q0
qc.barrier()
qc.measure([0, 1], [0, 1])
counts = AerSimulator().run(qc, shots=1024).result().get_counts()
```

![Circuito de Bell](../../quantum/img/bell_circuito.png)

Resultado con `python quantum/bell_state.py --seed 7`:

| Resultado | Veces | Porcentaje | Teórico |
|---|---|---|---|
| 00 | 503 | 49.1 % | 50 % |
| 01 | 0 | 0 % | 0 % |
| 10 | 0 | 0 % | 0 % |
| 11 | 521 | 50.9 % | 50 % |

![Histograma de 1024 shots](../../quantum/img/bell_histograma.png)

**Análisis.** Solo aparecen 00 y 11: los dos qubits **siempre coinciden**, que es la firma del entrelazamiento. No salen exactamente 512 y 512 porque cada shot es aleatorio; la desviación esperada es √(1024 · 0.5 · 0.5) = 16 resultados, y 503/521 está dentro de ese margen. El script también imprime las amplitudes antes de medir: +0.7071 = 1/√2 para |00⟩ y |11⟩.

> **Orden de bits en Qiskit:** Qiskit escribe los resultados como `q1 q0` (el qubit 0 a la derecha). Como |Φ⁺⟩ es simétrico, los resultados 00 y 11 se leen igual en ambos órdenes.

## 7. Hardware cuántico

### Tecnologías de qubits
| | Superconductores (transmones) | Trampas de iones |
|---|---|---|
| Qubit físico | Circuito superconductor con unión Josephson | Ion atrapado por campos electromagnéticos |
| Temperatura | ~10–15 mK (refrigerador de dilución) | Vacío ultra alto; iones enfriados por láser |
| Control | Pulsos de microondas | Pulsos de láser |
| Velocidad de compuerta | Rápida (decenas de ns, aprox.) | Lenta (µs a ms, aprox.) |
| Coherencia | Corta (del orden de 100 µs) | Larga (segundos o más) |
| Ejemplos | IBM, Google | IonQ, Quantinuum |

### Coherencia: T₁ y T₂
- **T₁ (relajación):** tiempo en que |1⟩ decae espontáneamente a |0⟩ al perder energía con el entorno.
- **T₂ (desfase):** tiempo en que se pierde la fase relativa entre |0⟩ y |1⟩, es decir, la superposición. Siempre T₂ ≤ 2T₁.
- **Decoherencia:** el entorno (calor, ruido electromagnético, vibraciones) "mide" el qubit sin que queramos. Todo el cálculo debe terminar antes de T₂.

### Criogenia
Los transmones necesitan estar a unos **10–15 milikelvin**, más fríos que el espacio exterior (~2.7 K). Un **refrigerador de dilución** usa una mezcla de helio-3 y helio-4 en varias etapas (~50 K, ~4 K, ~1 K, ~100 mK y la etapa final de mK). El frío elimina la agitación térmica que destruiría la coherencia, y permite que el circuito sea superconductor.

### Arquitectura híbrida CPU + QPU
```mermaid
flowchart LR
    CPU["CPU host clásico<br/>(von Neumann)"] --> CTRL["Electrónica de control<br/>genera pulsos"]
    CTRL -->|"microondas"| QPU["QPU criogénica<br/>~10-15 mK"]
    QPU -->|"señal de lectura"| RO["Lectura y digitalización"]
    RO --> CPU
```

1. El **CPU clásico** compila el circuito y lo traduce a pulsos.
2. La **electrónica de control**, a temperatura ambiente, genera los pulsos de microondas.
3. La **QPU**, dentro del refrigerador, aplica las compuertas.
4. La **lectura** se digitaliza y vuelve al CPU, que arma el histograma.

La QPU **no reemplaza** al CPU: es un **acelerador** que el computador clásico orquesta, como hace hoy una GPU.

### Comparación con nuestro simulador von Neumann
| | Nuestro CPU de 8 bits | Computador cuántico |
|---|---|---|
| Unidad de información | Bit (0 o 1) | Qubit (α\|0⟩ + β\|1⟩) |
| Estado de un registro de n unidades | 1 valor de 2ⁿ | 2ⁿ amplitudes a la vez |
| Operaciones | ALU: ADD, AND, NOT... (AND y OR pierden información) | Compuertas unitarias, siempre reversibles |
| Lectura | No altera el registro | Destructiva: colapsa el estado |
| Resultado | Determinista | Probabilístico, requiere muchos shots |
| Memoria | RAM, caché y memoria virtual | No se pueden copiar estados (teorema de no clonación) |
| Entorno | Temperatura ambiente | Criogénico, ~10-15 mK |
| Rol | Ejecuta todo el programa | Acelerador controlado por un CPU clásico |

## 8. Preguntas de repaso
1. ¿Qué diferencia hay entre un bit y un qubit?
2. ¿Por qué la compuerta H crea superposición y la CNOT crea entrelazamiento?
3. ¿Por qué el histograma no da exactamente 512 y 512?
4. ¿Qué miden T₁ y T₂?
5. ¿Por qué la QPU necesita un CPU clásico?
