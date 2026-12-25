# Manim Live demo

Tap play on any block.

## Shapes and text

```manim
from manim import *

class SquareToCircle(Scene):
    def construct(self):
        title = Text("Hello, Obsidian!").to_edge(UP)
        square = Square(color=BLUE, fill_opacity=0.5)
        circle = Circle(color=PINK, fill_opacity=0.5)
        self.play(Write(title), Create(square))
        self.play(Transform(square, circle))
        self.wait(0.5)
```

## LaTeX and a graph

```manim
from manim import *

class Parabola(Scene):
    def construct(self):
        eq = MathTex(r"\int_0^2 x^2\,dx = \frac{8}{3}").to_edge(UP)
        axes = Axes(x_range=[-1, 3, 1], y_range=[-1, 5, 1], x_length=7, y_length=4).to_edge(DOWN)
        graph = axes.plot(lambda x: x**2, x_range=[-1, 2.2], color=YELLOW)
        area = axes.get_area(graph, x_range=[0, 2], color=BLUE, opacity=0.5)
        self.play(Write(eq), Create(axes))
        self.play(Create(graph))
        self.play(FadeIn(area))
        self.wait(0.5)
```

## Interactive: drag the slider

```manim
from manim import *

class DragMe(InteractiveScene):
    def blueprint(self):
        circle = Circle(radius=1, color=BLUE, fill_opacity=0.6)
        slider = Slider(start=[-4, -2.5, 0], end=[4, -2.5, 0],
                        value_range=(0.5, 5), init_value=2, color=YELLOW)
        circle.add_reaction(lambda m: m.set_width(slider.get_value()))
        self.add(circle, slider)

    def construct(self):
        self.play(FadeOut(*self.mobjects))
```
