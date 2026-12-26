# Manim Live showcase

Tap play on any block. One scene plays at a time, and a scene stops when you scroll it off screen.
Everything here runs on your device. Only the last section needs [addons](#Addons). Made for Manim Live 1.3.0 or newer.

**Jump to:** [Basics](#Basics) · [Text and maths](#Text%20and%20maths) · [Graphs](#Graphs) · [Geometry](#Geometry) · [Motion](#Motion) · [Algorithms](#Algorithms) · [Physics](#Physics) · [Linear algebra and data](#Linear%20algebra%20and%20data) · [3D](#3D) · [Interactive](#Interactive) · [Addons](#Addons)

## Basics

### Square to circle

```manim
from manim import *
class SquareToCircle(Scene):
    def construct(self):
        title = Text("Hello, Obsidian!").to_edge(UP)
        square = Square(color=BLUE, fill_opacity=0.5)
        circle = Circle(color=PINK, fill_opacity=0.5)
        self.play(Write(title), Create(square))
        self.play(Transform(square, circle))
        self.play(square.animate.scale(1.5).set_color(YELLOW))
        self.wait(0.5)
```

### Shape parade

```manim
from manim import *
class ShapeParade(Scene):
    def construct(self):
        shapes = VGroup(
            Circle(color=RED), Square(color=ORANGE), Triangle(color=YELLOW), Star(5, color=GREEN),
            RegularPolygon(6, color=TEAL), Annulus(0.5, 1, color=BLUE), Sector(radius=1, angle=2, color=PURPLE),
            Ellipse(width=2, height=1, color=PINK),
        )
        for shape in shapes:
            shape.set_fill(shape.get_color(), 0.6).set_height(1.4)
        shapes.arrange_in_grid(rows=2, buff=0.9)
        self.play(LaggedStart(*[GrowFromCenter(m) for m in shapes], lag_ratio=0.15))
        self.play(LaggedStart(*[Rotate(m, PI) for m in shapes], lag_ratio=0.1))
        self.play(shapes.animate.arrange(RIGHT, buff=0.3).set_width(12))
        self.wait(0.5)
```

### Ways to appear and leave

```manim
from manim import *
class InAndOut(Scene):
    def construct(self):
        names = ["Create", "FadeIn", "GrowFromCenter", "SpinInFromNothing", "DrawBorderThenFill", "SpiralIn"]
        effects = [Create, FadeIn, GrowFromCenter, SpinInFromNothing, DrawBorderThenFill, SpiralIn]
        colors = [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE]
        cells = VGroup()
        for name, color in zip(names, colors):
            shape = RegularPolygon(6, color=color, fill_opacity=0.7).scale(0.8)
            cells.add(VGroup(shape, Text(name, font_size=22).next_to(shape, DOWN)))
        cells.arrange_in_grid(rows=2, buff=(1.6, 0.8))
        self.play(*[FadeIn(c[1]) for c in cells], run_time=0.5)
        self.play(*[fx(c[0]) for fx, c in zip(effects, cells)], run_time=2)
        self.wait(0.4)
        self.play(LaggedStart(*[FadeOut(c, shift=DOWN) for c in cells], lag_ratio=0.12))
```

### Pay attention

```manim
from manim import *
class Attention(Scene):
    def construct(self):
        words = VGroup(*[Text(w) for w in ["Indicate", "Circumscribe", "Flash", "Wiggle", "FocusOn", "Wave"]])
        words.arrange_in_grid(rows=3, buff=(2.5, 1.1))
        self.play(FadeIn(words))
        self.play(Indicate(words[0]))
        self.play(Circumscribe(words[1], color=BLUE))
        self.play(Flash(words[2], color=YELLOW, flash_radius=1.2))
        self.play(Wiggle(words[3]))
        self.play(FocusOn(words[4]), run_time=1)
        self.play(ApplyWave(words[5]))
```

## Text and maths

### Typing and colour

```manim
from manim import *
class Typing(Scene):
    def construct(self):
        a = Text("Notes that move", gradient=(BLUE, GREEN), font_size=64)
        b = Text("one letter at a time", font_size=36, color=GRAY_B).next_to(a, DOWN, buff=0.5)
        line = Underline(a, color=YELLOW)
        self.play(AddTextLetterByLetter(a), run_time=1.5)
        self.play(Create(line))
        self.play(AddTextLetterByLetter(b), run_time=1.5)
        self.wait(0.5)
```

### Solving the quadratic

```manim
from manim import *
class Quadratic(Scene):
    def construct(self):
        steps = [
            r"ax^2 + bx + c = 0",
            r"x^2 + \frac{b}{a}x = -\frac{c}{a}",
            r"\left(x + \frac{b}{2a}\right)^2 = \frac{b^2 - 4ac}{4a^2}",
            r"x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}",
        ]
        eq = MathTex(steps[0]).scale(1.4)
        self.play(Write(eq))
        for tex in steps[1:]:
            new = MathTex(tex).scale(1.4)
            self.play(TransformMatchingShapes(eq, new))
            self.wait(0.3)
            eq = new
        self.play(Create(SurroundingRectangle(eq, color=YELLOW, buff=0.3)))
        self.wait(0.5)
```

### Euler's identity

```manim
from manim import *
class Euler(Scene):
    def construct(self):
        general = MathTex("e^{i\\theta}", "=", "\\cos\\theta", "+", "i\\sin\\theta").scale(1.6)
        general[0].set_color(YELLOW)
        general[2].set_color(BLUE)
        general[4].set_color(GREEN)
        at_pi = MathTex("e^{i\\pi}", "+", "1", "=", "0").scale(2.2)
        at_pi.set_color_by_gradient(YELLOW, BLUE)
        self.play(Write(general))
        self.wait(0.3)
        self.play(general.animate.to_edge(UP))
        self.play(TransformFromCopy(general, at_pi))
        self.play(Circumscribe(at_pi))
```

### Adding up odd numbers

```manim
from manim import *
class OddNumbers(Scene):
    def construct(self):
        colors = [RED, ORANGE, YELLOW, GREEN, BLUE]
        size = 0.8
        corner = LEFT * 4.5 + DOWN * 2
        label = MathTex("1 = 1^2").scale(1.3).move_to(RIGHT * 3.2)
        total = "1"
        for n in range(1, 6):
            layer = VGroup()
            for i in range(n):
                for j in range(n):
                    if max(i, j) == n - 1:
                        layer.add(Square(size, color=WHITE, stroke_width=1, fill_color=colors[n - 1], fill_opacity=0.8)
                                  .move_to(corner + RIGHT * i * size + UP * j * size))
            if n > 1:
                total += f"+{2 * n - 1}"
            new = MathTex(f"{total} = {n}^2").scale(1.1).move_to(RIGHT * 3.2)
            anims = [FadeIn(layer, shift=0.3 * (DOWN + LEFT))]
            anims.append(Write(label) if n == 1 else Transform(label, new))
            self.play(*anims, run_time=0.8)
        self.wait(0.5)
```

## Graphs

### Area under a parabola

```manim
from manim import *
class Parabola(Scene):
    def construct(self):
        eq = MathTex(r"\int_0^2 x^2\,dx = \frac{8}{3}").to_edge(UP)
        axes = Axes(x_range=[-1, 3, 1], y_range=[-1, 5, 1], x_length=7, y_length=4).to_edge(DOWN)
        graph = axes.plot(lambda x: x**2, x_range=[-1, 2.2], color=YELLOW)
        self.play(Write(eq), Create(axes))
        self.play(Create(graph))
        rects = axes.get_riemann_rectangles(graph, x_range=[0, 2], dx=0.5, stroke_width=0.5)
        self.play(FadeIn(rects))
        for dx in [0.25, 0.1, 0.05]:
            finer = axes.get_riemann_rectangles(graph, x_range=[0, 2], dx=dx, stroke_width=0.3)
            self.play(Transform(rects, finer), run_time=0.7)
        self.wait(0.5)
```

### A tangent sliding along a curve

```manim
from manim import *
class SlidingTangent(Scene):
    def construct(self):
        axes = Axes(x_range=[-3, 3, 1], y_range=[-2, 2, 1], x_length=11, y_length=6)
        f = lambda x: np.sin(1.5 * x)
        df = lambda x: 1.5 * np.cos(1.5 * x)
        graph = axes.plot(f, color=BLUE)
        x = ValueTracker(-2.6)
        dot = always_redraw(lambda: Dot(axes.c2p(x.get_value(), f(x.get_value())), color=YELLOW))
        def tangent():
            a = x.get_value()
            return Line(axes.c2p(a - 0.7, f(a) - 0.7 * df(a)), axes.c2p(a + 0.7, f(a) + 0.7 * df(a)), color=RED)
        line = always_redraw(tangent)
        text = Text("slope", font_size=32).to_corner(UR).shift(LEFT)
        slope = DecimalNumber(df(-2.6), num_decimal_places=2, include_sign=True).next_to(text, RIGHT)
        slope.add_updater(lambda m: m.set_value(df(x.get_value())))
        self.play(Create(axes), Create(graph))
        self.add(line, dot, text, slope)
        self.play(x.animate.set_value(2.6), run_time=5, rate_func=smooth)
```

### Where the sine wave comes from

```manim
from manim import *
class UnitCircle(Scene):
    def construct(self):
        center = LEFT * 4.5
        circle = Circle(radius=1.5, color=WHITE).move_to(center)
        axes = Axes(x_range=[0, 4 * PI, PI], y_range=[-1, 1, 1], x_length=8, y_length=3, tips=False).shift(RIGHT * 2)
        t = ValueTracker(0)
        tip = lambda: center + 1.5 * np.array([np.cos(t.get_value()), np.sin(t.get_value()), 0])
        radius = always_redraw(lambda: Line(center, tip(), color=YELLOW))
        dot = always_redraw(lambda: Dot(tip(), color=RED))
        wave = always_redraw(lambda: axes.plot(np.sin, x_range=[0, max(0.02, t.get_value())], color=RED))
        link = always_redraw(lambda: DashedLine(tip(), axes.c2p(t.get_value(), np.sin(t.get_value())), color=GRAY))
        self.play(Create(circle), Create(axes))
        self.add(radius, link, wave, dot)
        self.play(t.animate.set_value(4 * PI), run_time=7, rate_func=linear)
```

### Building a square wave

```manim
from manim import *
class Fourier(Scene):
    def construct(self):
        axes = Axes(x_range=[-PI, PI, PI / 2], y_range=[-1.5, 1.5, 1], x_length=12, y_length=5.5, tips=False)
        def partial_sum(n):
            return lambda x: sum(4 / PI * np.sin((2 * k + 1) * x) / (2 * k + 1) for k in range(n))
        graph = axes.plot(partial_sum(1), color=BLUE)
        label = Text("1 wave", font_size=36).to_edge(UP)
        self.play(Create(axes), Create(graph), FadeIn(label))
        for n, color in [(2, TEAL), (3, GREEN), (6, YELLOW), (15, RED)]:
            self.play(
                Transform(graph, axes.plot(partial_sum(n), color=color)),
                Transform(label, Text(f"{n} waves", font_size=36).to_edge(UP)),
            )
            self.wait(0.3)
```

### Rose curves

```manim
from manim import *
class Roses(Scene):
    def construct(self):
        roses = VGroup()
        for k, color in [(2, RED), (3, ORANGE), (5, YELLOW), (4, GREEN), (7, BLUE), (6, PURPLE)]:
            def point(t, k=k):
                r = 1.4 * np.cos(k * t)
                return np.array([r * np.cos(t), r * np.sin(t), 0])
            roses.add(ParametricFunction(point, t_range=[0, TAU, 0.02], color=color))
        roses.arrange_in_grid(rows=2, buff=0.8)
        self.play(LaggedStart(*[Create(r) for r in roses], lag_ratio=0.2), run_time=5)
        self.play(*[Rotate(r, PI / 2) for r in roses])
```

## Geometry

### Pythagoras without words

```manim
from manim import *
class Pythagoras(Scene):
    def construct(self):
        a, b = 1.6, 3.0
        s = a + b
        o = np.array([-s / 2, -s / 2 - 0.2, 0])
        p = lambda x, y: o + np.array([x, y, 0])
        frame = Polygon(p(0, 0), p(s, 0), p(s, s), p(0, s), color=WHITE)
        tri = lambda *pts: Polygon(*[p(*q) for q in pts], color=WHITE, stroke_width=2, fill_color=BLUE, fill_opacity=0.7)
        before = VGroup(
            tri((0, 0), (a, 0), (0, b)), tri((a, 0), (s, 0), (s, a)),
            tri((s, a), (s, s), (b, s)), tri((0, b), (0, s), (b, s)),
        )
        after = VGroup(
            tri((0, a), (0, s), (a, s)), tri((a, a), (s, a), (s, 0)),
            tri((a, a), (a, s), (0, a)), tri((a, 0), (a, a), (s, 0)),
        )
        c2 = MathTex("c^2", color=YELLOW).scale(1.5).move_to(frame)
        a2 = MathTex("a^2", color=YELLOW).scale(1.2).move_to(p(a / 2, a / 2))
        b2 = MathTex("b^2", color=YELLOW).scale(1.5).move_to(p(a + b / 2, a + b / 2))
        self.play(Create(frame), FadeIn(before))
        self.play(Write(c2))
        self.wait(0.5)
        self.play(FadeOut(c2), Transform(before, after), run_time=2)
        self.play(Write(a2), Write(b2))
        self.play(Write(MathTex("a^2 + b^2 = c^2").to_edge(UP, buff=0.3)))
        self.wait(0.5)
```

### Shape arithmetic

```manim
from manim import *
class Booleans(Scene):
    def construct(self):
        left = Circle(radius=1.4, color=BLUE, fill_opacity=0.4).shift(LEFT * 0.8)
        right = Circle(radius=1.4, color=RED, fill_opacity=0.4).shift(RIGHT * 0.8)
        pair = VGroup(left, right).shift(UP * 1.5)
        self.play(FadeIn(pair))
        results = VGroup()
        for name, op, color in [("Union", Union, GREEN), ("Intersection", Intersection, YELLOW), ("Difference", Difference, PINK), ("Exclusion", Exclusion, ORANGE)]:
            shape = op(left, right, color=color, fill_opacity=0.7)
            results.add(VGroup(shape, Text(name, font_size=40).next_to(shape, DOWN)))
        targets = results.copy().scale(0.55).arrange(RIGHT, buff=0.8).to_edge(DOWN, buff=0.6)
        for result, target in zip(results, targets):
            self.play(FadeIn(result[0]), run_time=0.4)
            self.play(Transform(result, target), run_time=0.7)
        self.wait(0.5)
```

### Koch snowflake

```manim
from manim import *
class Koch(Scene):
    def construct(self):
        def refine(points):
            out = []
            for a, b in zip(points, points[1:] + points[:1]):
                d = (b - a) / 3
                out += [a, a + d, a + d + rotate_vector(d, PI / 3), a + 2 * d]
            return out
        points = [3 * np.array([np.sin(TAU * k / 3), np.cos(TAU * k / 3), 0]) for k in range(3)]
        flake = Polygon(*points, color=BLUE, stroke_width=2, fill_opacity=0.3)
        self.play(Create(flake))
        for color in [TEAL, GREEN, YELLOW, WHITE]:
            points = refine(points)
            self.play(Transform(flake, Polygon(*points, color=color, stroke_width=2, fill_opacity=0.3)))
        self.wait(0.5)
```

### Growing a tree

```manim
from manim import *
class FractalTree(Scene):
    def construct(self):
        levels = [VGroup() for _ in range(9)]
        def grow(start, direction, depth):
            if depth == len(levels):
                return
            end = start + direction
            color = interpolate_color(ManimColor("#8B5A2B"), GREEN, depth / 8)
            levels[depth].add(Line(start, end, color=color, stroke_width=max(1, 9 - depth)))
            grow(end, rotate_vector(direction, 0.42) * 0.76, depth + 1)
            grow(end, rotate_vector(direction, -0.42) * 0.76, depth + 1)
        grow(DOWN * 3.6, UP * 1.8, 0)
        for level in levels:
            self.play(*[Create(branch) for branch in level], run_time=0.45)
        self.wait(0.5)
```

### Spirograph

```manim
from manim import *
class Spirograph(Scene):
    def construct(self):
        big, small, arm = 3.0, 1.1, 0.9
        t = ValueTracker(0)
        def center(a):
            return (big - small) * np.array([np.cos(a), np.sin(a), 0])
        def pen(a):
            b = -(big - small) / small * a
            return center(a) + arm * np.array([np.cos(b), np.sin(b), 0])
        wheel = always_redraw(lambda: Circle(radius=small, color=GRAY).move_to(center(t.get_value())))
        stick = always_redraw(lambda: Line(center(t.get_value()), pen(t.get_value()), color=GRAY))
        dot = always_redraw(lambda: Dot(pen(t.get_value()), color=YELLOW))
        trail = ParametricFunction(pen, t_range=[0, 11 * TAU, 0.05], color=YELLOW, stroke_width=3)
        self.add(Circle(radius=big, color=WHITE), wheel, stick, dot)
        self.play(Create(trail), t.animate.set_value(11 * TAU), run_time=14, rate_func=linear)
        self.play(FadeOut(wheel), FadeOut(stick), FadeOut(dot))
```

## Motion

### Easing race

```manim
from manim import *
class Easing(Scene):
    def construct(self):
        funcs = [("linear", linear), ("smooth", smooth), ("rush_into", rush_into),
                 ("rush_from", rush_from), ("there_and_back", there_and_back), ("ease_out_bounce", rate_functions.ease_out_bounce)]
        dots = VGroup()
        for i, (name, _) in enumerate(funcs):
            y = 2.5 - i
            self.add(Text(name, font_size=26).move_to([-5, y, 0]), Line([-2.8, y, 0], [5.5, y, 0], color=GRAY_D))
            dots.add(Dot([-2.8, y, 0], radius=0.16, color=interpolate_color(BLUE, YELLOW, i / 5)))
        self.add(dots)
        self.play(*[dot.animate(rate_func=f).shift(RIGHT * 8.3) for dot, (_, f) in zip(dots, funcs)], run_time=4)
        self.wait(0.5)
```

### Ripples through a grid

```manim
from manim import *
class Ripple(Scene):
    def construct(self):
        dots = VGroup(*[Dot([x * 0.6, y * 0.6, 0], radius=0.09, color=BLUE) for x in range(-9, 10) for y in range(-5, 6)])
        ordered = sorted(dots, key=lambda d: np.linalg.norm(d.get_center()))
        self.play(LaggedStart(*[GrowFromCenter(d) for d in ordered], lag_ratio=0.005), run_time=1.5)
        self.play(LaggedStart(*[
            d.animate(rate_func=there_and_back).scale(2.2).set_color(YELLOW) for d in ordered
        ], lag_ratio=0.01), run_time=3)
        self.play(ApplyPointwiseFunction(lambda p: rotate_vector(p, 0.5 * np.linalg.norm(p)), dots), run_time=2)
```

### Zooming camera

```manim
from manim import *
class Zoom(MovingCameraScene):
    def construct(self):
        axes = Axes(x_range=[-1, 10, 1], y_range=[-1.5, 1.5, 1], x_length=12, y_length=5)
        graph = axes.plot(lambda x: np.sin(x) * np.exp(-0.1 * x), x_range=[0, 10], color=GREEN)
        dot = Dot(axes.c2p(0, 0), color=YELLOW)
        self.play(Create(axes), Create(graph))
        self.camera.frame.save_state()
        self.play(self.camera.frame.animate.scale(0.4).move_to(dot), FadeIn(dot))
        self.camera.frame.add_updater(lambda m: m.move_to(dot))
        self.play(MoveAlongPath(dot, graph), run_time=5, rate_func=linear)
        self.camera.frame.clear_updaters()
        self.play(Restore(self.camera.frame))
```

### Warping the plane

```manim
from manim import *
class Warp(Scene):
    def construct(self):
        plane = NumberPlane(x_range=[-6, 6, 1], y_range=[-4, 4, 1], background_line_style={"stroke_color": TEAL, "stroke_width": 2})
        plane.prepare_for_nonlinear_transform()
        formula = MathTex(r"(x, y) \to (x + \sin y,\ y + \sin x)").add_background_rectangle().to_edge(UP)
        self.play(Create(plane), run_time=1.5)
        self.play(FadeIn(formula))
        self.play(plane.animate.apply_function(lambda p: p + np.array([np.sin(p[1]), np.sin(p[0]), 0])), run_time=3)
        self.wait(0.5)
```

## Algorithms

### Bubble sort

```manim
from manim import *
class BubbleSort(Scene):
    def construct(self):
        values = [5, 2, 7, 3, 8, 1, 6, 4]
        bars = [Rectangle(width=0.8, height=v * 0.65, fill_color=BLUE, fill_opacity=0.8, stroke_width=1) for v in values]
        x = lambda i: -4.2 + 1.2 * i
        for i, bar in enumerate(bars):
            bar.next_to([x(i), -2.8, 0], UP, buff=0)
        self.play(LaggedStart(*[GrowFromEdge(b, DOWN) for b in bars], lag_ratio=0.1))
        for end in range(len(values) - 1, 0, -1):
            for i in range(end):
                if values[i] > values[i + 1]:
                    values[i], values[i + 1] = values[i + 1], values[i]
                    left, right = bars[i], bars[i + 1]
                    left.set_fill(YELLOW)
                    self.play(left.animate.shift(RIGHT * 1.2), right.animate.shift(LEFT * 1.2), run_time=0.22)
                    left.set_fill(BLUE)
                    bars[i], bars[i + 1] = right, left
            bars[end].set_fill(GREEN)
        bars[0].set_fill(GREEN)
        self.wait(0.7)
```

### Breadth-first search

```manim
from manim import *
class BreadthFirst(Scene):
    def construct(self):
        edges = [(0, 1), (0, 2), (1, 3), (1, 4), (2, 5), (2, 6), (4, 7), (5, 7), (6, 8)]
        layout = {0: [0, 3, 0], 1: [-3, 1.2, 0], 2: [3, 1.2, 0], 3: [-5, -0.8, 0], 4: [-1.5, -0.8, 0],
                  5: [1.5, -0.8, 0], 6: [5, -0.8, 0], 7: [0, -2.8, 0], 8: [5, -2.8, 0]}
        lines = {e: Line(layout[e[0]], layout[e[1]], color=GRAY) for e in edges}
        nodes = {}
        for n, pos in layout.items():
            circle = Circle(radius=0.4, color=WHITE, fill_color=GRAY_E, fill_opacity=1).move_to(pos)
            nodes[int(n)] = VGroup(circle, Text(str(n), font_size=30).move_to(pos))
        self.play(*[Create(line) for line in lines.values()])
        self.play(*[FadeIn(nodes[n]) for n in range(9)])
        seen, queue = [0], [0]
        self.play(nodes[0][0].animate.set_fill(YELLOW_E))
        while len(queue) > 0:
            n = queue.pop(0)
            for a, b in edges:
                if n not in (a, b):
                    continue
                other = b if a == n else a
                if other in seen:
                    continue
                seen.append(other)
                queue.append(other)
                path = Line(layout[n], layout[other], color=YELLOW, stroke_width=6).set_z_index(-1)
                self.play(Create(path), nodes[other][0].animate.set_fill(YELLOW_E), run_time=0.4)
            self.play(nodes[n][0].animate.set_fill(GREEN_E), run_time=0.25)
        self.wait(0.5)
```

### Finding primes

```manim
from manim import *
class Sieve(Scene):
    def construct(self):
        cells = VGroup()
        for n in range(1, 61):
            box = Square(0.95, stroke_width=1, color=GRAY, fill_color=BLACK, fill_opacity=1)
            cells.add(VGroup(box, Text(str(n), font_size=26).move_to(box)))
        cells.arrange_in_grid(rows=5, buff=0.1)
        self.play(FadeIn(cells))
        self.play(cells[0].animate.set_opacity(0.2), run_time=0.3)
        crossed = [1]
        for p, color in [(2, RED), (3, ORANGE), (5, GREEN), (7, PURPLE)]:
            self.play(cells[p - 1][0].animate.set_fill(color, 0.9), run_time=0.4)
            hits = [m for m in range(p * p, 61, p) if m not in crossed]
            crossed += hits
            self.play(LaggedStart(*[cells[m - 1].animate.set_opacity(0.2) for m in hits], lag_ratio=0.05), run_time=0.9)
        primes = [n for n in range(11, 61) if n not in crossed]
        self.play(*[cells[n - 1][0].animate.set_fill(BLUE, 0.9) for n in primes])
        self.wait(0.7)
```

### Towers of Hanoi

```manim
from manim import *
class Hanoi(Scene):
    def construct(self):
        count = 4
        x = [-4, 0, 4]
        self.add(Line([-6, -2.2, 0], [6, -2.2, 0]))
        self.add(*[Line([a, -2.2, 0], [a, 1.4, 0], color=GRAY) for a in x])
        colors = [RED, YELLOW, GREEN, BLUE]
        disks = [RoundedRectangle(corner_radius=0.2, width=1.2 + 0.6 * i, height=0.5, fill_color=colors[i],
                                  fill_opacity=1, stroke_width=1) for i in range(count)]
        pegs = [list(range(count - 1, -1, -1)), [], []]
        for level, d in enumerate(pegs[0]):
            disks[d].move_to([x[0], -1.9 + 0.55 * level, 0])
        self.play(*[FadeIn(d) for d in disks])
        moves = []
        def solve(n, a, b, c):
            if n == 0:
                return
            solve(n - 1, a, c, b)
            moves.append((a, c))
            solve(n - 1, b, a, c)
        solve(count, 0, 1, 2)
        for a, c in moves:
            d = pegs[a].pop()
            height = -1.9 + 0.55 * len(pegs[c])
            pegs[c].append(d)
            path = VMobject().set_points_as_corners([disks[d].get_center(), [x[a], 2.2, 0], [x[c], 2.2, 0], [x[c], height, 0]])
            self.play(MoveAlongPath(disks[d], path), run_time=0.55)
        self.wait(0.5)
```

## Physics

### Double pendulum

```manim
from manim import *
class DoublePendulum(Scene):
    def construct(self):
        top = UP * 0.4
        state = [2.2, 2.6, 0.0, 0.0]
        def step(dt):
            a, b, u, v = state
            d = a - b
            k = 3 - np.cos(2 * d)
            g = 4
            du = (-3 * g * np.sin(a) - g * np.sin(a - 2 * b) - 2 * np.sin(d) * (v * v + u * u * np.cos(d))) / k
            dv = 2 * np.sin(d) * (2 * u * u + 2 * g * np.cos(a) + v * v * np.cos(d)) / k
            state[2] += du * dt
            state[3] += dv * dt
            state[0] += state[2] * dt
            state[1] += state[3] * dt
        def elbow():
            return top + 1.7 * np.array([np.sin(state[0]), -np.cos(state[0]), 0])
        def end():
            return elbow() + 1.7 * np.array([np.sin(state[1]), -np.cos(state[1]), 0])
        rods = VGroup(Line(top, elbow()), Line(elbow(), end()))
        bobs = VGroup(Dot(elbow(), radius=0.15, color=BLUE), Dot(end(), radius=0.15, color=RED))
        def update(m, dt):
            for _ in range(20):
                step(dt / 20)
            m[0].put_start_and_end_on(top, elbow())
            m[1].put_start_and_end_on(elbow(), end())
            bobs[0].move_to(elbow())
            bobs[1].move_to(end())
        rods.add_updater(update)
        trail = TracedPath(end, stroke_color=YELLOW, stroke_width=2)
        self.add(trail, rods, bobs, Dot(top))
        self.wait(10)
```

### Projectiles

```manim
from manim import *
class Projectiles(Scene):
    def construct(self):
        ground = Line([-6.5, -3, 0], [6.5, -3, 0], color=GREEN)
        self.play(Create(ground))
        g, speed = 9.8, 10.6
        shots = []
        for degrees, color in [(15, RED), (30, ORANGE), (45, YELLOW), (60, GREEN), (75, BLUE)]:
            a = degrees * DEGREES
            time = 2 * speed * np.sin(a) / g
            def at(t, a=a):
                return np.array([-5.8 + speed * np.cos(a) * t, -3 + speed * np.sin(a) * t - g * t * t / 2, 0])
            path = ParametricFunction(at, t_range=[0, time, 0.02], color=color)
            ball = Dot(at(0), color=color)
            label = Text(f"{degrees}°", font_size=24, color=color).next_to(path.get_top(), UP, buff=0.12)
            shots += [Create(path, rate_func=linear, run_time=2 * time), MoveAlongPath(ball, path, rate_func=linear, run_time=2 * time), FadeIn(label)]
        self.play(*shots)
        self.wait(0.5)
```

### Solar system

```manim
from manim import *
class Orbits(Scene):
    def construct(self):
        sun = Dot(radius=0.45, color=YELLOW)
        time = ValueTracker(0)
        self.add(*[Dot([np.sin(i * 12.9) * 7, np.cos(i * 78.2) * 4, 0], radius=0.015, color=GRAY_B) for i in range(70)])
        self.play(GrowFromCenter(sun))
        for r, size, color in [(0.9, 0.07, GRAY), (1.4, 0.12, ORANGE), (2.0, 0.13, BLUE), (2.6, 0.1, RED), (3.5, 0.26, GOLD)]:
            def place(m, r=r):
                angle = 9 * time.get_value() / r ** 1.5
                m.move_to([r * np.cos(angle), r * np.sin(angle), 0])
            planet = Dot(radius=size, color=color)
            planet.add_updater(place)
            self.add(Circle(radius=r, color=GRAY_D, stroke_width=1), planet)
        self.play(time.animate.set_value(8), run_time=9, rate_func=linear)
```

### Wave interference

```manim
from manim import *
class Interference(Scene):
    def construct(self):
        axes = VGroup(*[Axes(x_range=[0, 12, 1], y_range=[-2, 2, 1], x_length=12, y_length=2.1, tips=False) for _ in range(3)])
        axes.arrange(DOWN, buff=0.35)
        t = ValueTracker(0)
        one = lambda x: np.sin(2 * x - 3 * t.get_value())
        two = lambda x: np.sin(2.4 * x + 3 * t.get_value())
        self.add(axes)
        self.add(always_redraw(lambda: axes[0].plot(one, color=BLUE)))
        self.add(always_redraw(lambda: axes[1].plot(two, color=RED)))
        self.add(always_redraw(lambda: axes[2].plot(lambda x: one(x) + two(x), color=PURPLE)))
        self.play(t.animate.set_value(6), run_time=7, rate_func=linear)
```

### Flow lines

```manim
from manim import *
class Flow(Scene):
    def construct(self):
        def field(p):
            return np.array([np.sin(p[1]), np.cos(p[0]), 0])
        arrows = ArrowVectorField(field, x_range=[-7, 7, 0.7], y_range=[-4, 4, 0.7])
        self.play(FadeIn(arrows))
        self.play(arrows.animate.set_opacity(0.5))
        for start, color in [((-5, -2), YELLOW), ((-2, 1), GREEN), ((1, -1), PINK), ((3, 2), ORANGE), ((-4, 3), TEAL)]:
            p = np.array([start[0], start[1], 0.0])
            points = [p]
            for _ in range(160):
                p = p + 0.05 * field(p)
                points.append(p)
            curve = VMobject(color=color, stroke_width=4).set_points_as_corners(points)
            self.play(Create(curve), run_time=1)
        self.wait(0.5)
```

## Linear algebra and data

### A matrix moves space

```manim
from manim import *
class Shear(LinearTransformationScene):
    def construct(self):
        self.add_vector([2, 1], color=YELLOW)
        self.apply_matrix([[1, 1], [0, 1]])
        self.wait(0.4)
        self.apply_matrix([[0, -1], [1, 0]])
        self.wait(0.5)
```

### Matrix times vector

```manim
from manim import *
class MatrixProduct(Scene):
    def construct(self):
        m = Matrix([[2, 1], [0, 3]])
        v = Matrix([[4], [5]])
        r = Matrix([[13], [15]])
        row = VGroup(m, v, MathTex("="), r).arrange(RIGHT, buff=0.4).scale(1.3)
        self.play(Write(m), Write(v))
        self.play(FadeIn(row[2]), Create(r.get_brackets()))
        for i, work in enumerate([r"2\cdot4 + 1\cdot5 = 13", r"0\cdot4 + 3\cdot5 = 15"]):
            box = SurroundingRectangle(m.get_rows()[i], color=YELLOW)
            col = SurroundingRectangle(v.get_columns()[0], color=BLUE)
            line = MathTex(work).to_edge(DOWN, buff=1)
            self.play(Create(box), Create(col), Write(line))
            self.play(FadeIn(r.get_entries()[i], scale=2))
            self.play(FadeOut(box), FadeOut(col), FadeOut(line), run_time=0.5)
        self.wait(0.5)
```

### Changing bar chart

```manim
from manim import *
class Bars(Scene):
    def construct(self):
        title = Title("Notes written per day")
        chart = BarChart([3, 5, 2, 8, 6, 9, 4], bar_names=["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                         y_range=[0, 10, 2], x_length=10, y_length=5,
                         bar_colors=[BLUE, TEAL, GREEN, YELLOW, ORANGE, RED, PURPLE])
        self.play(Write(title), Create(chart))
        self.wait(0.3)
        self.play(chart.animate.change_bar_values([6, 4, 7, 3, 9, 5, 8]), run_time=1.5)
        self.wait(0.5)
```

### Estimating pi with random dots

```manim
from manim import *
import random

class MonteCarlo(Scene):
    def construct(self):
        random.seed(7)
        square = Square(6).shift(LEFT * 2.5)
        circle = Circle(radius=3, color=YELLOW).move_to(square)
        self.play(Create(square), Create(circle))
        inside = 0
        label = Text("pi is about", font_size=34).move_to([3.6, 0.6, 0])
        number = DecimalNumber(0, num_decimal_places=3, font_size=64, color=YELLOW).next_to(label, DOWN)
        self.add(label, number)
        for batch in range(12):
            dots = VGroup()
            for _ in range(50):
                x, y = random.uniform(-3, 3), random.uniform(-3, 3)
                hit = x * x + y * y < 9
                if hit:
                    inside += 1
                dots.add(Dot(square.get_center() + np.array([x, y, 0]), radius=0.04, color=GREEN if hit else RED))
            number.set_value(4 * inside / (50 * (batch + 1)))
            self.play(FadeIn(dots), run_time=0.35)
        self.wait(0.7)
```

### The bell curve appears

```manim
from manim import *
import random

class Galton(Scene):
    def construct(self):
        random.seed(3)
        rows, bins = 8, 9
        pegs = VGroup(*[Dot([(k - r / 2) * 0.7, 3.4 - 0.42 * r, 0], radius=0.05, color=GRAY) for r in range(rows) for k in range(r + 1)])
        self.play(FadeIn(pegs))
        counts = [0] * bins
        for wave in range(9):
            drops = []
            for _ in range(8):
                slot, points = 0, [np.array([0, 3.8, 0])]
                for r in range(rows):
                    slot += random.randint(0, 1)
                    points.append(np.array([(slot - (r + 1) / 2) * 0.7, 3.4 - 0.42 * (r + 1), 0]))
                points.append(np.array([(slot - rows / 2) * 0.7, -3.6 + 0.17 * counts[slot], 0]))
                counts[slot] += 1
                ball = Dot(points[0], radius=0.08, color=interpolate_color(BLUE, YELLOW, abs(slot - 4) / 4))
                drops.append(MoveAlongPath(ball, VMobject().set_points_as_corners(points), rate_func=linear))
            self.play(LaggedStart(*drops, lag_ratio=0.12), run_time=1)
        self.wait(0.7)
```

## 3D

### A rippling surface

```manim
from manim import *
class RippleSurface(ThreeDScene):
    def construct(self):
        self.set_camera_orientation(phi=60 * DEGREES, theta=-45 * DEGREES)
        axes = ThreeDAxes(x_range=[-4, 4], y_range=[-4, 4], z_range=[-2, 2], x_length=8, y_length=8, z_length=4)
        surface = Surface(
            lambda u, v: axes.c2p(u, v, 1.2 * np.cos(1.6 * np.sqrt(u * u + v * v)) * np.exp(-0.15 * (u * u + v * v))),
            u_range=[-4, 4], v_range=[-4, 4], resolution=(24, 24), checkerboard_colors=[BLUE_D, TEAL_D], stroke_width=0.3,
        )
        self.play(Create(axes), Create(surface), run_time=2)
        self.begin_ambient_camera_rotation(rate=0.5)
        self.wait(5)
```

### Platonic solids

```manim
from manim import *
class Solids(ThreeDScene):
    def construct(self):
        self.set_camera_orientation(phi=70 * DEGREES, theta=-90 * DEGREES)
        solids = [Tetrahedron(edge_length=1.6), Cube(side_length=1.4), Octahedron(edge_length=1.4),
                  Dodecahedron(edge_length=0.65), Icosahedron(edge_length=1)]
        shapes = [s if isinstance(s, Cube) else s.faces for s in solids]
        for i, (shape, color) in enumerate(zip(shapes, [RED, ORANGE, YELLOW, GREEN, BLUE])):
            shape.set_fill(color, 0.6).set_stroke(WHITE, 1.5).move_to([-5 + 2.5 * i, 0, 0])
        self.play(LaggedStart(*[FadeIn(s) for s in shapes], lag_ratio=0.2))
        self.play(*[Rotate(s, PI, axis=np.array([1, 1, 1])) for s in shapes], run_time=3)
```

### Torus and helix

```manim
from manim import *
class TorusKnot(ThreeDScene):
    def construct(self):
        self.set_camera_orientation(phi=55 * DEGREES, theta=30 * DEGREES)
        torus = Torus(major_radius=2.4, minor_radius=0.7, resolution=(28, 14), fill_opacity=0.5, checkerboard_colors=[PURPLE_D, PURPLE_E])
        def wind(t):
            r = 2.4 + 0.85 * np.cos(7 * t)
            return np.array([r * np.cos(2 * t), r * np.sin(2 * t), 0.85 * np.sin(7 * t)])
        knot = ParametricFunction(wind, t_range=[0, TAU, 0.01], color=YELLOW, stroke_width=5)
        self.play(FadeIn(torus))
        self.begin_ambient_camera_rotation(rate=0.3)
        self.play(Create(knot), run_time=5, rate_func=linear)
```

### Lorenz attractor

Two paths start almost at the same point, then drift apart.

```manim
from manim import *
class Lorenz(ThreeDScene):
    def construct(self):
        self.set_camera_orientation(phi=75 * DEGREES, theta=-60 * DEGREES)
        self.begin_ambient_camera_rotation(rate=0.2)
        curves = []
        for start, color in [(0.1, BLUE), (0.101, YELLOW)]:
            x, y, z = start, 0.0, 20.0
            points = []
            for _ in range(2400):
                dx, dy, dz = 10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z
                x, y, z = x + dx * 0.008, y + dy * 0.008, z + dz * 0.008
                points.append([x * 0.13, y * 0.13, (z - 25) * 0.13])
            curves.append(VMobject(color=color, stroke_width=2).set_points_as_corners(points))
        self.play(*[Create(c) for c in curves], run_time=9, rate_func=linear)
```

## Interactive

Drag, tap and type. These scenes wait for you: use the controls under the picture to move on, or press Stop.

### Slider and switch

```manim
from manim import *
class DragMe(InteractiveScene):
    def blueprint(self):
        circle = Circle(radius=1, color=BLUE, fill_opacity=0.6).shift(UP * 0.5)
        slider = Slider(start=[-4, -2.7, 0], end=[4, -2.7, 0], value_range=(0.5, 5), init_value=2, color=YELLOW)
        switch = Switch(True).to_corner(UR, buff=0.8)
        circle.add_reaction(lambda m: m.set_width(slider.get_value()))
        circle.add_reaction(lambda m: m.set_color(BLUE if switch.get_value() else RED))
        self.add(circle, slider, switch)

    def construct(self):
        self.play(FadeOut(*self.mobjects))
```

### Tune a wave

```manim
from manim import *
class TuneWave(InteractiveScene):
    def blueprint(self):
        axes = Axes(x_range=[0, 10, 1], y_range=[-2, 2, 1], x_length=12, y_length=4.4).shift(UP * 1.2)
        size = Slider(start=[-3, -2.2, 0], end=[5, -2.2, 0], value_range=(0.1, 2), init_value=1, color=BLUE)
        speed = Slider(start=[-3, -3.2, 0], end=[5, -3.2, 0], value_range=(0.5, 6), init_value=2, color=GREEN)
        labels = VGroup(Text("height", font_size=28).move_to([-4.6, -2.2, 0]), Text("frequency", font_size=28).move_to([-4.6, -3.2, 0]))
        def draw():
            return axes.plot(lambda x: size.get_value() * np.sin(speed.get_value() * x), color=YELLOW)
        wave = draw()
        wave.add_reaction(lambda m: m.become(draw()))
        self.add(axes, wave, labels, size, speed)

    def construct(self):
        self.play(FadeOut(*self.mobjects))
```

### Drag the triangle

Drag any corner. The three angles always add up to 180°.

```manim
from manim import *
class Triangle180(InteractiveScene):
    def blueprint(self):
        points = [DraggablePoint([-3, -2, 0], color=RED), DraggablePoint([3, -2, 0], color=GREEN), DraggablePoint([0.5, 2, 0], color=BLUE)]
        def angle_at(i):
            here, a, b = [points[(i + k) % 3].get_center() for k in range(3)]
            u, v = a - here, b - here
            return np.arccos(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v) + 1e-9)) / DEGREES
        def draw():
            return Polygon(*[p.get_center() for p in points], color=WHITE, fill_color=GRAY, fill_opacity=0.3)
        shape = draw()
        shape.add_reaction(lambda m: m.become(draw()))
        self.add(shape)
        for i, (p, color) in enumerate(zip(points, [RED, GREEN, BLUE])):
            number = DecimalNumber(angle_at(i), num_decimal_places=0, unit=r"^\circ", color=color).move_to([-3 + 3 * i, 3.4, 0])
            number.add_reaction(lambda m, i=i: m.set_value(angle_at(i)))
            self.add(number)
        self.add(*points)

    def construct(self):
        self.play(FadeOut(*self.mobjects))
```

### Taylor polynomials

```manim
from manim import *
import math

class Taylor(InteractiveScene):
    def blueprint(self):
        axes = Axes(x_range=[-7, 7, 1], y_range=[-3, 3, 1], x_length=13, y_length=5.5).shift(UP * 0.7)
        slider = Slider(start=[-4, -3.2, 0], end=[4, -3.2, 0], value_range=(1, 9), init_value=1, color=YELLOW)
        def terms():
            return int(round(slider.get_value()))
        def poly(x):
            y = sum((-1) ** k * x ** (2 * k + 1) / math.factorial(2 * k + 1) for k in range(terms()))
            return max(-3.2, min(3.2, y))
        def draw():
            return axes.plot(poly, color=YELLOW)
        def count():
            return Text("1 term" if terms() == 1 else f"{terms()} terms", font_size=30, color=YELLOW).move_to([5.6, -3.2, 0])
        curve, label = draw(), count()
        curve.add_reaction(lambda m: m.become(draw()))
        label.add_reaction(lambda m: m.become(count()))
        self.add(axes, axes.plot(np.sin, color=BLUE), curve, label, slider)

    def construct(self):
        self.play(FadeOut(*self.mobjects))
```

### Spin it yourself

Drag to orbit.

```manim
from manim import *
class Orbit(InteractiveThreeDScene):
    def blueprint(self):
        self.set_camera_orientation(phi=65 * DEGREES, theta=-45 * DEGREES)
        saddle = Surface(lambda u, v: np.array([u, v, 0.3 * (u * u - v * v)]), u_range=[-2.2, 2.2], v_range=[-2.2, 2.2],
                         resolution=(18, 18), checkerboard_colors=[RED_D, ORANGE], stroke_width=0.3)
        self.add(ThreeDAxes(x_length=8, y_length=8, z_length=5), saddle)

    def construct(self):
        self.play(FadeOut(*self.mobjects))
```

## Addons

These need extra packages. Open the command palette and run **Manim Live: Install missing addons for this note** to get them all.

### A circuit

Needs `manim-circuit`.

```manim
from manim import *
from manim_circuit import *

class LoopCircuit(Scene):
    def construct(self):
        v = VoltageSource(5).shift(LEFT * 3)
        r = Resistor(10).shift(UP * 2 + LEFT)
        i = Inductor(2).shift(UP * 2 + RIGHT * 2)
        parts = VGroup(v, r, i)
        self.play(LaggedStart(*[Create(p) for p in parts], lag_ratio=0.3))
        circuit = Circuit()
        circuit.add_components(v, r, i)
        circuit.add_wire(v.get_terminals("positive"), r.get_terminals("left"))
        circuit.add_wire(r.get_terminals("right"), i.get_terminals("left"))
        circuit.add_wire(i.get_terminals("right"), v.get_terminals("negative"))
        self.play(Create(circuit))
        self.wait(0.5)
```

### Meshing gears

Needs `manim-gearbox`.

```manim
from manim import *
from manim_gearbox import *

class Gears(Scene):
    def construct(self):
        small = Gear(12, module=0.3, stroke_opacity=0, fill_color=BLUE, fill_opacity=1)
        large = Gear(24, module=0.3, stroke_opacity=0, fill_color=RED, fill_opacity=1)
        small.shift(LEFT * 3.4)
        large.mesh_to(small)
        self.play(GrowFromCenter(small), GrowFromCenter(large))
        self.play(Rotate(small, 12 * small.pitch_angle, rate_func=linear), Rotate(large, -12 * large.pitch_angle, rate_func=linear), run_time=6)
```

### Arrays

Needs `manim-data-structures`.

```manim
from manim import *
from manim_data_structures import *

class Arrays(Scene):
    def construct(self):
        arr = MArray(self, [5, 3, 8, 1], label="Array")
        arr.shift(LEFT * 2 + UP)
        self.play(Create(arr))
        arr.append_elem(9)
        pointer = MArrayPointer(self, arr, 0, label="i")
        self.play(Create(pointer))
        pointer.shift_to_elem(3)
        arr.update_elem_value(3, 42)
        self.wait(0.5)
```

### Graphs and stacks

Needs `manim-dsa`.

```manim
from manim import *
from manim_dsa import *

class Dsa(Scene):
    def construct(self):
        graph = {"0": [("1", 4), ("2", 2)], "1": [("3", 5)], "2": [("3", 1)], "3": []}
        places = {"0": [-5, 0, 0], "1": [-3, 1.6, 0], "2": [-3, -1.6, 0], "3": [-1, 0, 0]}
        self.play(Create(MGraph(graph, places, style=MGraphStyle.PURPLE)))
        stack = MStack([3, 7], style=MStackStyle.GREEN).shift(RIGHT * 3 + DOWN * 1.5)
        self.play(Create(stack))
        self.play(stack.animate.append(9))
        self.play(stack.animate.pop())
        self.wait(0.5)
```

### Rubik's cube

Needs `manim-rubikscube`.

```manim
from manim import *
from manim_rubikscube import *

class Cubing(ThreeDScene):
    def construct(self):
        self.set_camera_orientation(phi=60 * DEGREES, theta=160 * DEGREES)
        cube = RubiksCube().scale(0.6).move_to(ORIGIN)
        self.play(FadeIn(cube))
        for move in ["F", "U", "R"]:
            self.play(CubeMove(cube, move), run_time=0.8)
        self.wait(0.5)
```

### Electric field

Needs `manim-physics`.

```manim
from manim import *
from manim_physics.electromagnetism.electrostatics import *

class Charges(Scene):
    def construct(self):
        plus = Charge(2, LEFT * 2)
        minus = Charge(-2, RIGHT * 2)
        field = ElectricField(plus, minus)
        self.play(FadeIn(plus), FadeIn(minus))
        self.play(FadeIn(field))
        self.wait(0.5)
```

### Neural network

Needs `manim-ml`.

```manim
from manim import *
from manim_ml.neural_network import *
from manim_ml.neural_network.animations.dropout import make_neural_network_dropout_animation

class Network(ThreeDScene):
    def construct(self):
        nn = NeuralNetwork(
            [FeedForwardLayer(n, rectangle_color=BLUE) for n in [3, 5, 3, 5, 4]],
            layer_spacing=0.4,
        )
        nn.scale(1.6)
        nn.move_to(ORIGIN)
        self.play(FadeIn(nn))
        self.play(make_neural_network_dropout_animation(nn, dropout_rate=0.25, do_forward_pass=True))
        self.wait(0.5)
```

### Convolutional network

Needs `manim-ml`.

```manim
from manim import *
from manim_ml.neural_network import *

class Convolution(ThreeDScene):
    def construct(self):
        nn = NeuralNetwork(
            [
                Convolutional2DLayer(1, 7, 3, filter_spacing=0.32),
                Convolutional2DLayer(3, 5, 3, filter_spacing=0.32, activation_function="ReLU"),
                FeedForwardLayer(3, activation_function="Sigmoid"),
            ],
            layer_spacing=0.25,
        )
        nn.scale(1.8)
        nn.move_to(ORIGIN)
        self.add(nn)
        self.play(nn.make_forward_pass_animation(), run_time=10)
        self.wait(0.5)
```

### Finite state machine

Needs `manim-automata`.

```manim
from manim import *
from manim_automata import *

class Machine(MovingCameraScene):
    def construct(self):
        # Usually you would save this from JFLAP and write xml_file="machine.jff".
        machine = ManimAutomaton(json_template={"structure": {"type": "fa", "automaton": {
            "state": [
                {"@id": "0", "@name": "even", "x": "0", "y": "0", "initial": None, "final": None},
                {"@id": "1", "@name": "odd", "x": "200", "y": "0"},
            ],
            "transition": [
                {"from": "0", "to": "1", "read": "1"},
                {"from": "1", "to": "0", "read": "1"},
                {"from": "0", "to": "0", "read": "0"},
                {"from": "1", "to": "1", "read": "0"},
            ],
        }}})
        self.camera.frame.set(width=machine.width + 14).move_to(machine).shift(UP * 2)
        word = machine.construct_automaton_input("1010").next_to(machine, UP, buff=2)
        self.play(FadeIn(machine), FadeIn(word))
        for sequence in machine.play_string(word):
            for step in sequence:
                self.play(step, run_time=0.4)
```
