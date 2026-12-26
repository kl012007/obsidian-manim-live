class _Logger:
    def debug(self, *args):
        pass

    def info(self, *args):
        pass

    def warning(self, message, *args):
        v'console.warn("[manim-live addon]", String(message))'

    def error(self, message, *args):
        v'console.error("[manim-live addon]", String(message))'

    def setLevel(self, level):
        pass

DEBUG = 10
INFO = 20
WARNING = 30
ERROR = 40

def getLogger(name=None):
    return _Logger()
