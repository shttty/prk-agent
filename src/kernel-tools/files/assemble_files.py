from prk_tool import config, host
from prk_tools.hashline import Session

def assemble_files(ctx):
    ctx._options = config(__package__)

    def execute(name, args):
        return host.file_call(name, **args)

    ctx._session = Session(execute=execute, check_native_edit=host.check_native_edit, trace=host.trace, **ctx._options)
