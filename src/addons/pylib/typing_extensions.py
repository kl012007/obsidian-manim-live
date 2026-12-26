def cast(kind, value):
    return value

def _any(*args, **kwargs):
    return _any

Any = Optional = Union = _any
Callable = v'__wan_abstract(function (x) { return typeof x === "function"; })'
Iterable = v'__wan_abstract(function (x) { return x !== null && x !== undefined && typeof x[Symbol.iterator] === "function"; })'
Sequence = v'__wan_abstract(function (x) { return typeof x === "string" || Array.isArray(x); })'
Mapping = v'__wan_abstract(function (x) { return ρσ_instanceof(x, dict); })'
MutableMapping = Mapping
Iterator = Generator = v'__wan_abstract(function (x) { return !!x && typeof x.next === "function"; })'
List = Dict = Tuple = Set = FrozenSet = Type = Literal = Self = _any
Hashable = Annotated = ClassVar = Final = TypeAlias = Concatenate = ParamSpecArgs = NoReturn = Never = _any
Collection = Iterable
Reversible = Sized = SupportsFloat = SupportsInt = SupportsIndex = Text = AnyStr = Unpack = Required = NotRequired = _any
TypeVar = ParamSpec = TypeVarTuple = NewType = _any
TYPE_CHECKING = False

class Generic:
    pass

class Protocol:
    pass

class NamedTuple:
    pass

class TypedDict:
    pass

def overload(f):
    return f

def override(f):
    return f

def final(f):
    return f

def runtime_checkable(f):
    return f

def get_type_hints(x):
    return {}

def get_args(x):
    return []
