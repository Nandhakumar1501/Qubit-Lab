"""
Optional independent Python verification script for Qubit Lab physics.
Runs with pure Python standard library (cmath/math), and also cross-checks
against Qiskit Statevector if qiskit is installed in the environment.
"""

import cmath
import math

INV_SQRT2 = 1.0 / math.sqrt(2.0)


def mat_vec(m, v):
    return [
        m[0][0] * v[0] + m[0][1] * v[1],
        m[1][0] * v[0] + m[1][1] * v[1],
    ]


def bloch_coords(v):
    a, b = v[0], v[1]
    overlap = a.conjugate() * b
    return (
        2.0 * overlap.real,
        2.0 * overlap.imag,
        (a.real ** 2 + a.imag ** 2) - (b.real ** 2 + b.imag ** 2),
    )


def fidelity(v1, v2):
    inner = v1[0].conjugate() * v2[0] + v1[1].conjugate() * v2[1]
    return abs(inner) ** 2


GATES = {
    "I": [[1, 0], [0, 1]],
    "X": [[0, 1], [1, 0]],
    "Y": [[0, -1j], [1j, 0]],
    "Z": [[1, 0], [0, -1]],
    "H": [[INV_SQRT2, INV_SQRT2], [INV_SQRT2, -INV_SQRT2]],
    "S": [[1, 0], [0, 1j]],
    "T": [[1, 0], [0, cmath.exp(1j * math.pi / 4.0)]],
}


def rx(a):
    c, s = math.cos(a / 2.0), math.sin(a / 2.0)
    return [[c, -1j * s], [-1j * s, c]]


def ry(a):
    c, s = math.cos(a / 2.0), math.sin(a / 2.0)
    return [[c, -s], [s, c]]


def rz(a):
    return [[cmath.exp(-1j * a / 2.0), 0], [0, cmath.exp(1j * a / 2.0)]]


def assert_vec_close(actual, expected, tol=1e-12):
    for x, y in zip(actual, expected):
        assert abs(x - y) < tol, f"Expected {expected}, got {actual}"


def main():
    ket0 = [1 + 0j, 0 + 0j]

    # Project 25 benchmark table (p. 147)
    assert_vec_close(bloch_coords(ket0), (0, 0, 1))
    assert_vec_close(bloch_coords(mat_vec(GATES["X"], ket0)), (0, 0, -1))

    h0 = mat_vec(GATES["H"], ket0)
    assert_vec_close(bloch_coords(h0), (1, 0, 0))

    hz0 = mat_vec(GATES["Z"], h0)
    assert_vec_close(bloch_coords(hz0), (-1, 0, 0))

    hs0 = mat_vec(GATES["S"], h0)
    assert_vec_close(bloch_coords(hs0), (0, 1, 0))

    hzh0 = mat_vec(GATES["H"], hz0)
    assert_vec_close(bloch_coords(hzh0), (0, 0, -1))
    assert abs(fidelity(hzh0, mat_vec(GATES["X"], ket0)) - 1.0) < 1e-12

    # Rotation gate checks
    assert_vec_close(bloch_coords(mat_vec(rx(math.pi / 2), ket0)), (0, -1, 0))
    assert_vec_close(bloch_coords(mat_vec(ry(math.pi / 2), ket0)), (1, 0, 0))
    assert_vec_close(bloch_coords(mat_vec(rz(math.pi / 2), h0)), (0, 1, 0))

    # Optional Qiskit parity check
    try:
        from qiskit import QuantumCircuit
        from qiskit.quantum_info import Statevector

        qc = QuantumCircuit(1)
        qc.h(0)
        qc.z(0)
        qc.h(0)
        sv = Statevector.from_instruction(qc)
        assert abs(fidelity(hzh0, list(sv.data)) - 1.0) < 1e-12
        print("Pure Python + Qiskit Statevector parity checks passed.")
    except ImportError:
        print("Pure Python physics parity checks passed (Qiskit not installed; skipped Qiskit check).")


if __name__ == "__main__":
    main()
