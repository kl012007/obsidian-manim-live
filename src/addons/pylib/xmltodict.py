def parse(source, **kwargs):
    text = source.read() if hasattr(source, "read") else source
    return v'__wan_xml(text)'
