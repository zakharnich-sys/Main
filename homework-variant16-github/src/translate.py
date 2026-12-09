"""Evaluate compile-time constants and emit a YAML 1.2 document."""

import json

from .syntax import ConfigError, parse


def evaluate(node, constants):
    """Resolve a syntax node using earlier declarations."""
    kind, value, *position = node
    if kind == "number":
        return value
    if kind == "array":
        return [evaluate(item, constants) for item in value]
    if kind == "dictionary":
        return evaluate_dictionary(value, constants)
    if value not in constants:
        message = f"строка {position[0]}: неизвестная константа {value}"
        raise ConfigError(message)
    return constants[value]


def evaluate_dictionary(entries, constants):
    """Build an ordered mapping and report duplicate keys."""
    result = {}
    for key, node, line in entries:
        if key in result:
            raise ConfigError(f"строка {line}: повтор ключа {key}")
        result[key] = evaluate(node, constants)
    return result


def scalar(value):
    """Return a YAML inline scalar or empty container."""
    return json.dumps(value, ensure_ascii=False)


def yaml_lines(value, depth=0):
    """Yield the indented lines of a block-style YAML representation."""
    prefix = "  " * depth
    if isinstance(value, dict) and value:
        for key, child in value.items():
            yield from yaml_item(scalar(key) + ":", child, depth)
    elif isinstance(value, list) and value:
        for child in value:
            yield from yaml_item("-", child, depth)
    else:
        yield prefix + scalar(value)


def yaml_item(marker, child, depth):
    """Choose inline or block representation for a container entry."""
    head = "  " * depth + marker
    if isinstance(child, (dict, list)) and child:
        yield head
        yield from yaml_lines(child, depth + 1)
    else:
        yield head + " " + scalar(child)


def translate(text):
    """Translate a source document into YAML without writing any files."""
    declarations, root = parse(text)
    constants = {}
    for name, node, line in declarations:
        if name in constants:
            raise ConfigError(f"строка {line}: повтор константы {name}")
        constants[name] = evaluate(node, constants)
    return "\n".join(("---", *yaml_lines(evaluate(root, constants)))) + "\n"
