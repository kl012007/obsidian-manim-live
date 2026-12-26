def indent(text, prefix):
    return "\n".join([prefix + line if line.strip() else line for line in text.split("\n")])

def dedent(text):
    lines = text.split("\n")
    margins = [len(l) - len(l.lstrip()) for l in lines if l.strip()]
    cut = min(margins) if margins else 0
    return "\n".join([l[cut:] for l in lines])
