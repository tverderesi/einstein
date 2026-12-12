# Overcomplicating Things: Making Einstein Summation Notation Turing Complete

### An unnecessarily elaborate approach to general-purpose computing through tensor contractions.

> “Einstein summation notation has successfully described physical phenomena for over a century. Unfortunately, it cannot render a dropdown menu. This article proposes an extension to address this deeply unimportant limitation.”

## Abstract

We present Einstein, an experimental functional programming language combining finite index equations, inferred contraction domains, immutable structured values, and unbounded state recurrence. A TypeScript compiler lowers the language to JavaScript. The accompanying implementation includes a CLI, a browser playground, numerical and general-purpose examples, automated tests, and measured benchmarks. We establish universality of the ideal extended language by an effective reduction from deterministic two-counter machines. We do not establish universality of finite tensor algebra, superior performance, or a compelling reason to undertake this work. The first is false, the second is contradicted by measurements, and the third is outside the scope of the grant proposal.

## 1. A notation with an unfortunate lack of menus

The idea is to write the relationship between array entries and let the language work out the loops. When you need a result that changes over time, you describe one step and say when to stop. The examples below keep those two jobs separate: calculating entries and deciding what happens next.

An **index** names a position. In Einstein code, the first position is
`0`, so `A[0]` is the first element of a list and `A[0, 1]` is the second
element of the first row of a matrix.

Start with two vectors, `[1, 2, 3]` and `[4, 5, 6]`. Their **dot product**
multiplies matching entries and adds the results. Einstein summation is
shorthand for that addition: when an index such as `k` is repeated for
summation, write the product without an explicit summation sign. Here is the
shorthand next to an explicit sum, followed by its three terms:

\[
\begin{aligned}
A_kB^k &= \sum_{k=0}^{2} A_kB^k \\
       &= 1\cdot4 + 2\cdot5 + 3\cdot6 = 32.
\end{aligned}
\]

The textbook tensor convention pairs a lower and an upper index. Einstein
source uses ordinary bracketed positions instead. In this code `k` appears
twice on the right and has no output position, so the result is a single number:

```einstein
let A = [1, 2, 3];
let B = [4, 5, 6];
let dot = A[k] * B[k];
emit dot;
```

Now keep an output position. In `y[i] = M[i, k] * x[k]`, `i` is a **free
index**: the left-hand side asks for one answer per row. Hold `i` fixed and
sum over `k`, the shared column/vector position. For row `i = 0`,
`[1, 2, 3]` times `[10, 20, 30]` gives
`1 * 10 + 2 * 20 + 3 * 30 = 140`. The next row gives `320`:

```einstein
let M = [[1, 2, 3], [4, 5, 6]];
let x = [10, 20, 30];
let y[i] = M[i, k] * x[k];
emit y;
```

Matrix multiplication keeps two output positions: `i` selects a row of
`A`, `j` selects a column of `B`, and `k` is summed over their shared
axis. In matrix-component shorthand:

\[
C_{ij}=A_{ik}B_{kj}.
\]

Each output entry is itself a dot product. For example, `C[0, 0]` is
`1 * 7 + 2 * 9 + 3 * 11 = 58`. Written as Einstein source:

```einstein
let A = [[1, 2, 3], [4, 5, 6]];
let B = [[7, 8], [9, 10], [11, 12]];
let C[i, j] = A[i, k] * B[k, j];
emit C;
```

The actual output is `[[58,64],[139,154]]`. Run it with:

```sh
node src/cli.ts run examples/matmul.ein
```

This syntax specifies domains, projections, and reductions, rather than making the programmer write loop counters or mutation. The backend still needs an execution strategy, often loops. A tensor compiler does not become fraudulent merely because a processor eventually increments a register.

The restriction is mathematical rather than aesthetic: a fixed collection of finite, terminating contractions cannot perform arbitrary unbounded computation. Growing the matrix in one's imagination does not provide an execution semantics for growing it in the program. To earn the title, we must add something consequential and admit that we added it.

## 2. Foundations, with appropriate disclaimers about tensors

Einstein 0.1 operates on coordinate-indexed arrays. It does not track covariant and contravariant slots, metrics, units, or transformations between material and spatial configurations. In continuum mechanics, coordinate components acquire geometric meaning through transformation laws. Our array of FizzBuzz strings has not acquired such a law merely by being given a subscript.

For an equation with free coordinates f and contracted coordinates c, evaluation has the form

\[
C[f]=\sum_{c\in D}\phi(f,c).
\]

The compiler infers D from input tensor axes, checks agreement, and derives the output shape from the free indices. Explicit extents such as `i:4` allow generated domains even when no input supplies one. Repeated dummy indices must occur exactly twice in each outer additive term. Masks permit nonlinear pointwise expressions within a term; this is a specified language extension rather than a claim that all such expressions are multilinear tensor contractions.

The **Kronecker delta** is an equality indicator:
`delta(i, k)` returns `1` if the two indices are equal and `0` otherwise.
For instance `delta(2, 2)` is `1`, but `delta(2, 1)` is `0`.
If you write its values as a square table, the ones form the main diagonal:
it is the identity matrix. In a sum the delta keeps the matching term and
zeros out the others when the values being multiplied are finite.

```einstein
let A = [10, 20, 30, 40];
let copied[i: 4] = delta(i, k) * A[k];
emit copied;
```

Here `i: 4` declares four output positions, `0` through `3`.
The repeated `k` occurs in both `delta(i, k)` and `A[k]`, so it is summed
over the four positions of `A`. For `i = 2`, the third output position,
only `k = 2` contributes:

\[
\begin{aligned}
\mathrm{copied}[2] &= 0\cdot10 + 0\cdot20 \\
                    &\quad + 1\cdot30 + 0\cdot40 \\
                    &= A[2] = 30.
\end{aligned}
\]

Doing that for every `i` produces `[10, 20, 30, 40]`, a copy of `A`.
The [bundled delta example](../examples/delta.ein) is the same program.

### An if-shaped calculation with matrices

Take the diagonal from A and the rest from B:

\[
\begin{aligned}
m_{ij} &= \delta_{ij},\\
P_{ij} &= m_{ij} A_{ij} + (1-m_{ij}) B_{ij}.
\end{aligned}
\]

Both indices are free: evaluate each entry separately, with no summation or contraction.

```einstein
let A = [[10, 20], [30, 40]];
let B = [[1, 2], [3, 4]];
let picked[i, j] = delta(i, j) * A[i, j] + (1 - delta(i, j)) * B[i, j];
emit picked;
```

\[
\begin{aligned}
A &= \begin{bmatrix}10&20\\30&40\end{bmatrix},&
B &= \begin{bmatrix}1&2\\3&4\end{bmatrix},\\
m &= \begin{bmatrix}1&0\\0&1\end{bmatrix},&
P &= \begin{bmatrix}10&2\\3&40\end{bmatrix}.
\end{aligned}
\]

Multiplication by zero removes a value from the answer. It doesn’t promise to skip the computation that produces that value. We’ll use `select` for that in the next section.

The naive implementation performs the reduction in the earlier copy example. The optimized implementation can eliminate k for this certified finite literal vector. It does not allocate an identity matrix and then congratulate itself for multiplying by it.

There are subtleties. A rectangular delta can truncate or zero-extend a vector. Moreover, IEEE floating arithmetic gives `0 * Infinity = NaN`, so an algebraic identity over the reals does not automatically justify a JavaScript rewrite. The implemented optimizer declines rectangular, dynamic, and uncertified non-finite cases. Tests exercise these boundaries. The specification states the numeric domain instead of hiding the issue beneath the word “symbolic.”

## 3. Introducing the thing that actually supplies universality

We add immutable records, exact integer arithmetic, lazy Boolean selection, and an unbounded recurrence operator:

\[
s_0=s,\qquad s_{t+1}=F(s_t),\qquad
T=\min\{t\in\mathbb{N}:H(s_t)\}.
\]

`iterate(s,F,H)` returns s_T if T exists, and otherwise diverges. It checks H before applying the next transition. The implementation uses a constant-stack host loop, but the language meaning is a pure recurrence over immutable states.

For instance, this executable factorial program returns `2432902008176640000n`:

```einstein
fn step(s) = {n: s.n - 1n, value: s.value * s.n};
fn done(s) = s.n == 0n;
let result = iterate({n: 20n, value: 1n}, step, done);
emit result.value;
```

Write the state as the pair (n, v). The named function `step` is F in tuple shorthand:

\[
\begin{aligned}
F &= \lambda(n,v).\, (n-1,nv),\\
s_0 &= (20,1),\\
F(s_0) &= (19,20),\\
F(F(s_0)) &= (18,380),\\
s_{20} &= (0,20!) = (0,2432902008176640000).
\end{aligned}
\]

Repeated function application is the lambda-calculus connection. Einstein supplies records, exact integers, and `iterate` directly, rather than implementing the pure calculus.

For readable application chains, `x |> f(a)` passes x as the first argument to f, and pipelines associate left. This is conventional functional application syntax, not a new universality primitive.

The `n` suffix denotes exact BigInt arithmetic. Finite memory remains finite memory; the universality statement concerns the conventional ideal semantics with unbounded resources. JavaScript Number counters would instead lose integer precision and invalidate a purported exact simulation at sufficiently large values.

For `select`, the branch is chosen before its expression is evaluated:

\[
S(c)=
\begin{cases}
0 & c=0,\\
\operatorname{trunc}(10/c) & c\ne 0.
\end{cases}
\]

Only the chosen expression runs. Set c to zero:

```einstein
let count = 0n;
let perItem = select(count == 0n, 0n, 10n / count);
emit perItem;
```

\[
S(0)=0.
\]

The division never runs. A scalar `select` can choose a whole matrix, not mix its entries:

```einstein
let A = [[10, 20], [30, 40]];
let B = [[1, 2], [3, 4]];
let chosen = select(true, A, B);
emit chosen;
```

\[
\operatorname{select}(\mathrm{true},A,B)=A=
\begin{bmatrix}10&20\\30&40\end{bmatrix}.
\]

### 3.1 A universality proof that does not rely on a picture

A deterministic two-counter machine has a finite instruction table, two unbounded natural counters, and increment, conditional decrement/zero-test, and halt instructions. This is a standard universal machine model; the external computability premise is Minsky's result, not a new finding of this project [1].

Encode a configuration as `{pc:q,a:a,b:b}`. Each increment becomes a pure record expression. Each test/decrement becomes a lazy selector, for example:

```einstein
select(s.a == 0n,
       {pc: 4, a: s.a,      b: s.b},
       {pc: 2, a: s.a - 1n, b: s.b})
```

A finite selector chain dispatches on pc. A finite disjunction identifies halt labels. Unbounded `iterate` applies the transition until that predicate holds.

Each transition evaluates to exactly the record encoding of the corresponding machine successor. The proof is a case analysis on increment and the two zero-test outcomes. Induction on execution length then establishes equality of every finite prefix. The recurrence returns exactly when the machine halts, with identical final counters; otherwise it diverges. Composing this effective translation with the standard universality of two-counter machines establishes Turing completeness of the extended ideal language.

The complete construction, assumptions, simulation lemma, and halting-preservation argument are in [UNIVERSALITY.md](UNIVERSALITY.md). The executable translator is [counter-machine.ts](../src/counter-machine.ts). It produces ordinary Einstein source, without a machine-execution builtin. Tests check all instruction cases over small configurations and exact arithmetic beyond 2^53. Finite tests support the implementation; they do not replace the induction.

A surprising consequence deserves emphasis: the universal subset needs no tensor contraction. This is not a novel theorem about index notation. It is a conventional universal functional core living beside index equations, wearing the same lab coat.

### 3.2 Rule 110 and the temptation of attractive triangles

Rule 110 starts with a row of zeros and ones. To make the next row, update every cell at once from three bits in the old row: its left neighbor, itself, and its right neighbor. For example, `101` makes the middle cell `1`, while `111` makes it `0`. List the outputs for neighborhoods `111` through `000` in descending binary order and you get `01101110`, or 110 in decimal.

Cook arranged the starting row so that patterns moving through a repeating background collide in ways that implement a simple computing model called a cyclic tag system [2]. Because that model can simulate a Turing machine, so can Rule 110 with the right starting patterns.

In our [bundled example](../examples/rule110.ein), the row is finite and wraps around: the first and last cells are neighbors. We test all eight neighborhood cases against the binary rule encoding.

A fixed ring of sixteen Boolean cells has only 65,536 states. Drawing a longer history does not increase that state space. The demonstration therefore does not inherit Cook's universality proof. An actual reduction through Rule 110 would require an appropriate unbounded background representation and faithful computational encoding. We use the counter-machine construction for the theorem and reserve Rule 110 for its traditional purpose in experimental programming languages: making the output look reassuringly computational.

## 4. The compiler, which regrettably works

The compiler is written in TypeScript and targets JavaScript. It has no third-party package dependencies. Node.js 24 executes the TypeScript source using built-in type stripping; a build script writes browser-compatible JavaScript modules. This build is transpilation, not a static `tsc` validation step.

The compiler is the translator between the equations and the code that runs. Take `let dot = A[k] * B[k]` from the first section. It sees that `k` is repeated, that no output position keeps `k`, and that both arrays agree on how many positions it can visit. For the vectors in that example, here’s the same calculation written by hand in JavaScript:

```js
let dot = 0;
for (let k = 0; k < A.length; k++) {
  dot += A[k] * B[k];
}
```

Both versions give `32`. The loop above shows the idea rather than the compiler’s exact output. The Einstein version gives the translator the same information through the indices, not through a loop counter you have to maintain. The practical payoff is small. The fun is putting the equation back in the code after all that effort to keep the two apart.

The translation has six steps:

1. Break the source into pieces such as names, brackets, and operators, then group them into expressions.
2. Turn those expressions into a tree that records what the program says.
3. Check the names and function arguments, work out array sizes where possible, and check that shared indices agree.
4. Make an internal plan for an index equation: which positions to return, which positions to sum, and which terms add or subtract.
5. Simplify the plan only when the rewrite is safe, then write JavaScript.
6. Use helper functions for array access, delayed calculation of entries, sparse literals, output, and repeated state updates.

The generated JavaScript runs directly with those helpers; it doesn’t walk the source tree again. The CLI can save it as an ES module instead of running it immediately. `inspect` shows the internal equation plan, for anyone who wants to see where the missing loop went.

Type inference is partial. Literal categories and many shapes are inferred, but recursive function signatures, record-field types, and dynamic builtin results may remain unknown. Some failures remain runtime failures. There is no claim of a complete static type system or a type-soundness theorem. Diagnostics are useful but not yet source-mapped across all semantic passes.

## 5. Useful computation, against our better judgment

The code is next to the math it produces. Use **Try in playground** to run a block, or follow the example link for the original example. A matrix below sometimes shows the decisions an expression makes, not an extra array the program has to build. All array positions in these examples start at zero.

### Hello World

[Hello World](../examples/hello.ein) emits `Hello, World! The boundary conditions have been satisfied.` No indices were harmed.

```einstein
emit "Hello, World! The boundary conditions have been satisfied.";
```

### FizzBuzz

[FizzBuzz](../examples/fizzbuzz.ein) uses `i + 1` to try the numbers 1 through 30. Check divisibility by 15, 3, and 5 in that order. A 1 means the test passes; the first 1 in a row picks the label. With no 1, return the number as text.

\[
\begin{array}{c|ccc|l}
n & 15\mid n & 3\mid n & 5\mid n & \text{output}\\\hline
1 & 0&0&0&\text{"1"}\\
3 & 0&1&0&\text{Fizz}\\
5 & 0&0&1&\text{Buzz}\\
15& 1&1&1&\text{FizzBuzz}
\end{array}
\]

```einstein
fn fizz(n) = select(n % 15 == 0, "FizzBuzz",
  select(n % 3 == 0, "Fizz",
    select(n % 5 == 0, "Buzz", str(n))));
fn entry(i) = fizz(i + 1);
let result = tabulate(30, entry);
emit result;
```

These are four rows of decisions, not a matrix the program allocates. The nested `select` calls stop at the first match.

### Factorial and Fibonacci

[Factorial](../examples/factorial.ein) repeats the step from Section 3. The current counter multiplies the accumulator before decreasing:

\[
(20,1)\to(19,20)\to(18,380)\to\cdots\to(0,20!).
\]

```einstein
fn step(s) = {n: s.n - 1n, value: s.value * s.n};
fn done(s) = s.n == 0n;
let result = iterate({n: 20n, value: 1n}, step, done);
emit result.value;
```

It emits `2432902008176640000n`. [Fibonacci](../examples/fibonacci.ein) keeps consecutive terms instead: move the second term into the first slot, and put the sum in the second.

\[
(a,b)\mapsto(b,a+b),\qquad (0,1)\to(1,1)\to(1,2)\to(2,3)\to\cdots
\]

```einstein
fn step(s) = {n: s.n - 1n, a: s.b, b: s.a + s.b};
fn done(s) = s.n == 0n;
let result = iterate({n: 100n, a: 0n, b: 1n}, step, done);
emit result.a;
```

After 100 updates the first slot holds `354224848179261915075n`.

### Prime testing

[Prime testing](../examples/primes.ein) starts with divisor 2, rejects if the remainder is zero, and stops when the divisor squared exceeds the candidate. For 21, the test at 3 rejects it. For 29, none of 2 through 5 divides it, and \(6^2>29\).

\[
21\bmod3=0,\qquad
[29\bmod2,\;29\bmod3,\;29\bmod4,\;29\bmod5]=[1,2,1,4].
\]

```einstein
fn trial(n, d) = select(d * d > n, true,
  select(n % d == 0, false, trial(n, d + 1)));
fn prime(n) = n >= 2 && trial(n, 2);
fn entry(i) = select(prime(i + 1), str(i + 1), "");
let result = tabulate(30, entry);
emit result;
```

The output has one slot per candidate from 1 through 30. The nonempty entries are `"2", "3", "5", "7", "11", "13", "17", "19", "23", "29"`; the other slots contain `""`.

### Sorting

[Sorting](../examples/sorting.ein) counts smaller entries and earlier equal entries. The resulting destinations for `[4,2,4,1,3]` are `[3,1,4,0,2]`. For example, the two 4s keep their original order, at output positions 3 and 4.

Now use the delta to move each entry to its destination. In the matrix below, row \(k\) is an output position and column \(i\) is an input position. The one in each row says which value to copy:

\[
S_{ki}=\delta(\operatorname{rank}_i,k),\qquad
Sa=
\begin{bmatrix}
0&0&0&1&0\\
0&1&0&0&0\\
0&0&0&0&1\\
1&0&0&0&0\\
0&0&1&0&0
\end{bmatrix}
\begin{bmatrix}4\\2\\4\\1\\3\end{bmatrix}
=
\begin{bmatrix}1\\2\\3\\4\\4\end{bmatrix}.
\]

```einstein
let a = [4, 2, 4, 1, 3];
let rank[i] = mask(a[j] < a[i] || (a[j] == a[i] && j < i));
let sorted[k: 5] = a[i] * delta(rank[i], k);
emit sorted;
```

The line `a[i] * delta(rank[i], k)` calculates that product without first making `S`. Finding the ranks still takes quadratic work. The notation is doing the dressing up, not the speeding up.

### Palindrome

[Palindrome](../examples/palindrome.ein) stores `racecar` as character codes. Compare position \(i\) in the top row with position \(6-i\) in the original word, shown in the middle row. The bottom row marks mismatches:

\[
\begin{array}{c|rrrrrrr}
 &0&1&2&3&4&5&6\\\hline
w_i&114&97&99&101&99&97&114\\
w_{6-i}&114&97&99&101&99&97&114\\
\text{differs?}&0&0&0&0&0&0&0
\end{array}
\]

```einstein
let word = [114, 97, 99, 101, 99, 97, 114];
let mismatch = mask(word[i] != word[6 - i]);
emit mismatch == 0;
```

Here `mask` counts the true comparisons. It finds zero mismatches, so the program emits `true`.

### Binary search

[Binary search](../examples/binary-search.ein) looks for 9 in `[1,3,5,7,9,11,13]`. Each row shows the inclusive interval still in play, the middle index, and what it finds there:

\[
\begin{array}{c|c|c}
\text{interval}&\text{middle index}&\text{value}\\\hline
[0,6]&3&7\\
[4,6]&5&11\\
[4,4]&4&9
\end{array}
\]

```einstein
let a = [1, 3, 5, 7, 9, 11, 13];
fn mid(s) = floor((s.lo + s.hi) / 2);
fn step(s) = select(a[mid(s)] == 9,
  {lo: s.lo, hi: s.hi, found: mid(s)},
  select(a[mid(s)] < 9,
    {lo: mid(s) + 1, hi: s.hi, found: -1},
    {lo: s.lo, hi: mid(s) - 1, found: -1}));
fn done(s) = s.found >= 0 || s.lo > s.hi;
let result = iterate({lo: 0, hi: 6, found: -1}, step, done);
emit result.found;
```

Seven is too low and eleven is too high. The program keeps the other half each time and emits the index `4`.

### Matrix multiplication

[Matrix multiplication](../examples/matmul.ein) is the full array expression from Section 1. Keep the output row and column; sum over the position that both inputs share.

\[
AB=
\begin{bmatrix}1&2&3\\4&5&6\end{bmatrix}
\begin{bmatrix}7&8\\9&10\\11&12\end{bmatrix}
=\begin{bmatrix}58&64\\139&154\end{bmatrix}.
\]

```einstein
let A = [[1, 2, 3], [4, 5, 6]];
let B = [[7, 8], [9, 10], [11, 12]];
let C[i, j] = A[i, k] * B[k, j];
emit C;
```

For the bottom-right entry, `A[1, k] * B[k, 1]` adds \(4\cdot8+5\cdot10+6\cdot12=154\).

### Gradient descent

[Gradient descent](../examples/gradient-descent.ein) starts at \(x=10\) and tries to minimize \((x-3)^2\). Each iteration subtracts one tenth of the gradient supplied in the code:

\[
x_{t+1}=x_t-0.1\cdot2(x_t-3),\qquad
10\to8.6\to7.48\to\cdots
\]

```einstein
fn step(s) = {x: s.x - 0.1 * (2 * (s.x - 3)), n: s.n + 1};
fn done(s) = abs(2 * (s.x - 3)) < 0.000001;
let solution = iterate({x: 10, n: 0}, step, done, 1000);
emit solution;
```

In exact arithmetic, each update leaves 80% of the previous distance to 3. After 74 updates the program reports `{x: 3.0000004717990665, n: 74}`, when the absolute gradient is below \(10^{-6}\). The derivative was supplied by hand, not calculated by the compiler.

### Two-bar finite-element assembly

[Finite-element assembly](../examples/fem.ein) combines each bar’s local stiffness in global node order.

Take two bars in a line: bar 0 joins nodes 0 and 1, and bar 1 joins nodes 1 and 2. Each bar has unit axial stiffness. Its local matrix k maps its two end displacements to the corresponding nodal forces:

\[
\begin{aligned}
0 &\xleftrightarrow{\text{bar }0} 1 \xleftrightarrow{\text{bar }1} 2,\\
f_e &= k u_e,\qquad
k=\begin{bmatrix}1&-1\\-1&1\end{bmatrix}.
\end{aligned}
\]

Let u be the three node displacements. The matrix P for each bar picks out its two ends; its transpose puts the two forces back at those same nodes:

\[
\begin{aligned}
u_0^{\mathrm{bar}} &= P_0 u = (u_0,u_1)^{\mathsf T},\\
u_1^{\mathrm{bar}} &= P_1 u = (u_1,u_2)^{\mathsf T},\\
K &= \sum_{e=0}^1 P_e^{\mathsf T} k P_e.
\end{aligned}
\]

For example, the first bar’s selector reads nodes 0 and 1, and the second reads 1 and 2:

\[
P_0=\begin{bmatrix}1&0&0\\0&1&0\end{bmatrix},\qquad
P_1=\begin{bmatrix}0&1&0\\0&0&1\end{bmatrix}.
\]

In the code, `Q` computes k times P for each bar, then the repeated indices sum the bars' contributions into K:

```einstein
let P = [[[1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]]];
let ke = [[1, -1], [-1, 1]];
let Q[e, a, j] = ke[a, b] * P[e, b, j];
let K[i, j] = P[e, a, i] * Q[e, a, j];
emit K;
```

\[
K=\begin{bmatrix}1&-1&0\\-1&2&-1\\0&-1&1\end{bmatrix},
\qquad K_{11}=1+1=2.
\]

Node 1 belongs to both bars, so each adds 1 to its diagonal entry. Before the ends are fixed, translating all three nodes together stretches neither bar. The language finally encounters a problem for which its notation is helpful, and responds with visible discomfort.

That also explains \(K_{02}=0\): neither bar contains both outer nodes.

### Rule 110

[Rule 110](../examples/rule110.ein) emits a space-time matrix: time runs down the rows, and cell position runs across the columns. The full matrix is 9 by 16; here are times 0 to 2 and columns 5 to 8 around the original live cell:

\[
\begin{array}{c|cccc}
t\backslash i&5&6&7&8\\\hline
0&0&0&1&0\\
1&0&1&1&0\\
2&1&1&1&0
\end{array}
\]

```einstein
let initial = [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0];
fn rule(l, c, r) = (1 - l) * c * r + l * (1 - c) * r +
  l * c * (1 - r) + (1 - l) * c * (1 - r) +
  (1 - l) * (1 - c) * r;
fn value(t, i) = select(t == 0, initial[i],
  rule(value(t - 1, (i + 15) % 16), value(t - 1, i),
    value(t - 1, (i + 1) % 16)));
let history = grid(9, 16, value);
emit history;
```

At position 6, the first update sees `001`, so the 0 becomes 1. In the full matrix the ends wrap: at time 8, the last cell becomes 1 because it sees the first cell from time 7 as its right neighbor.

### Conway’s Game of Life

[Life](../examples/life.ein) stores the current generation as a matrix, not the whole time history. Here are rows 1 to 4 and columns 1 to 3 of the wrapping 16 by 16 board, before and after one step:

\[
\begin{bmatrix}
0&1&0\\0&0&1\\1&1&1\\0&0&0
\end{bmatrix}
\longrightarrow
\begin{bmatrix}
0&0&0\\1&0&1\\0&1&1\\0&1&0
\end{bmatrix}.
\]

```einstein
fn seed(i, j) = mask((i == 1 && j == 2) || (i == 2 && j == 3) ||
  (i == 3 && j >= 1 && j <= 3));
let initial = {cells: realize(grid(16, 16, seed)), generation: 0};
fn c(cells, i, j) =
  cells[(i + len(cells)) % len(cells), (j + len(cells)) % len(cells)];
fn neighbors(cells, i, j) =
  c(cells,i-1,j-1)+c(cells,i-1,j)+c(cells,i-1,j+1) +
  c(cells,i,j-1)+c(cells,i,j+1) +
  c(cells,i+1,j-1)+c(cells,i+1,j)+c(cells,i+1,j+1);
fn next(i, j, cells) = mask(neighbors(cells,i,j)==3 ||
  (c(cells,i,j)==1 && neighbors(cells,i,j)==2));
fn update(s, event) = select(event.reset, initial,
  {cells: realize(grid(len(s.cells), len(s.cells), next, s.cells)),
   generation: s.generation + 1});
fn render(s) = {tag: "automaton", cells: s.cells, generation: s.generation};
emit render(initial);
```

The empty cell \((2,1)\) has three live neighbors, so it becomes 1. The live cell \((1,2)\) has only one, so it becomes 0. The source emits the starting board; the playground’s Step button applies the next-generation function. After four steps the glider has moved one row down and one column right.

Additional examples cover delta simplification, reactive views, and SVG output.

## 6. Optimization and measurable disappointment

Implemented optimizations include a restricted delta identity rewrite, sparse literal representation, cell-wise laziness, scalar contraction fusion, and elimination of reduction-term arrays in optimized mode. The compiler does not perform contraction-order search, cross-binding fusion, general symbolic algebra, sparse zero-skipping schedules, or parallel code generation. Those are separate engineering projects rather than alternative names for a Map.

The benchmark suite checks all outputs before timing, warms each implementation five times, and records fifteen executions with median, minimum, and maximum wall times. Parsing and JavaScript function construction are excluded from execution timings; runtime creation, literals, and full output materialization are included. Handwritten JavaScript baselines reuse resident input arrays, so allocation is not matched. Fixed implementation order, very short samples, shared hardware, and absent confidence intervals limit interpretation.

The measured results below are taken directly from the recorded report, not estimated speedups.

| Kernel | JavaScript ms | Naive Einstein ms | Optimized Einstein ms |
|---|---:|---:|---:|
| delta-copy | 0.000300 | 0.982680 | 0.059059 |
| matrix-product | 0.030926 | 2.185470 | 1.507310 |
| dot-product | 0.007682 | 0.199901 | 0.209947 |
| sparse-dot | 0.001993 | 0.056616 | 0.039881 |

Recorded on v24.22.3, AMD EPYC 9V74 80-Core Processor, linux/x64, at 2026-11-27T04:45:19.282Z. Matrix-example compilation median: 0.886435 ms. See [raw JSON](../bench/results.json) and [full protocol/results](../bench/RESULTS.md).

The delta result shows the value of removing an unnecessary dimension of work. It does not show that the generic runtime is fast. The matrix result exposes the costs of wrapped accesses, callbacks, bounds validation, and memoization. Dot-product optimization can lose on this workload, and sparse storage does not yet skip zero iterations. Reporting only the delta speedup would constitute an efficient optimization of the abstract rather than the compiler.

Free output coordinates offer parallelization opportunities, while recurrence dependencies constrain temporal parallelism. Parallel floating reductions would additionally need a stated rounding and reproducibility policy. No parallel benchmark or speedup is claimed. The obvious next backend is specialized loops over flat numeric buffers, with domain checks hoisted out of hot paths.

The [Big O cost guide](COMPLEXITY.md) derives the implemented contraction costs and exposes examples whose compact notation hides poor algorithms. Matrix multiplication uses O(mkn) scalar work; the certified delta copy changes from O(n²) to O(n). The recursively defined Rule 110 history currently recomputes predecessor trees, costing O(W3^T) rather than a staged automaton’s O(WT). Exact integer programs additionally need bit-complexity accounting. These are analytical bounds under stated assumptions, separate from the measured wall times above.

## 7. At last, a user interface

The playground provides a source editor with highlighting, generated JavaScript and IR tabs, an execution console, tensor visualization, timings, and selectable examples. Its prominent documentation section includes this article, the specification, the universality proof, architecture notes, and measured benchmark tables. KaTeX typesets the LaTeX formulas; complete code examples can be opened directly in the editor. Compilation and execution take place in a module worker with an operational timeout. These limits keep the interface usable; they are not part of the ideal language semantics.

A reactive program supplies `initial`, `update(state,event)`, and `render(state)`. An event yields a new immutable state. Rendering yields a pure record interpreted by a small DOM/SVG host. The example implements a counter, case-insensitive search of mathematicians, and a conditional empty-result message. A separate program generates sine-curve points rendered as an SVG polyline. Life uses a continuously evolving 16×16 glider with Play/Pause, Step, Reset, and a generation counter; each clock event invokes the Einstein state reducer.

The host owns event delivery and effects. Einstein computes state and view values. This is a minimal functional rendering protocol, not a full layout engine or a React replacement. A React adapter could own the worker lifecycle and map view records to components; it remains a stretch design documented in the architecture, not a shipped integration.

Worker integration tests exercise every example and reactive messages. Visual interaction in a real browser is reported separately in [VALIDATION.md](VALIDATION.md); passing a worker test is not evidence of pixel-level correctness. The original dropdown limitation has nevertheless been addressed with an actual HTML select. The host supplied the tag, which is approximately how existing UI frameworks also remain on speaking terms with the browser.

## 8. Prior art and the limits of originality

APL and J have long explored executable mathematical notation, arrays, reductions, and higher-order operators; Iverson's historical account describes that lineage directly [3]. This project does not invent array programming or functional composition.

Futhark is a statically typed, purely functional, data-parallel array language with an optimizing compiler and CPU/GPU targets [4]. Einstein is an educational prototype with a much weaker type analysis and backend. Comparing the two without that qualification would require a confidence interval on the author's audacity.

TACO compiles tensor algebra expressions together with storage formats into efficient kernels, with substantive research on dense and sparse iteration [5]. Our inferred domains and scalar reduction callbacks are modest relatives of those ideas, not a competing sparse compilation theory. Einops also supplies readable named-axis einsum expressions [6]; named indices are established practice.

The project's contribution is therefore the particular small language, inspectable compiler, runnable examples, explicitly scoped reduction proof, reactive adapter, and measured accompanying narrative. No priority claim is made for index-based programming, functional tensor computation, symbolic delta elimination, or universality through recurrence.

## 9. Conclusion

Einstein can multiply matrices, assemble a tiny stiffness matrix, compute exact factorials, simulate a universal machine model in its ideal semantics, and ask the browser to show a list of mathematicians. Its execution is reproducible, its limitations are documented, and several of its benchmark numbers are inconvenient.

Finite contractions remain finite. Universality comes from the admitted extension. The dropdown menu works through a host adapter. The engineering undertaking is unnecessary, but its unnecessary parts are now available for inspection.

## References

1. Marvin Minsky. *Computation: Finite and Infinite Machines*. Prentice-Hall, 1967. The two-counter instruction model and halting premise are also stated in Jasper Berendsen, Taolue Chen, and David N. Jansen, “Undecidability of Cost-Bounded Reachability in Priced Probabilistic Timed Automata,” TAMC 2009, pp. 128–137, §2.2. [Author-hosted paper](https://www.cs.ox.ac.uk/people/taolue.chen/pub-papers/Tamc09.pdf).
2. Matthew Cook. “Universality in Elementary Cellular Automata.” *Complex Systems* 15(1), 2004, pp. 1–40. [Publisher abstract](https://www.complex-systems.com/abstracts/v15_i01_a01/). [DOI](https://doi.org/10.25088/ComplexSystems.15.1.1).
3. Kenneth E. Iverson. “A Personal View of APL.” [Author's essay, J Software](https://www.jsoftware.com/papers/APLPersonalView1.htm).
4. Futhark project. [Why Futhark?](https://futhark-lang.org/index.html).
5. Fredrik Kjolstad, Shoaib Kamil, Stephen Chou, David Lugato, and Saman Amarasinghe. *The Tensor Algebra Compiler*. MIT-CSAIL-TR-2017-003, 2017. [MIT repository and paper](https://dspace.mit.edu/entities/publication/7c5a633e-581c-4fdc-9bf7-5857ca09617f).
6. Einops project. [einops.einsum documentation](https://einops.rocks/api/einsum/).

External pages consulted during implementation on 2026-11-27. Sources establish prior work and the imported universality premise; the implementation claims and numerical results refer to this repository's checked artifacts.
