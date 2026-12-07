from prk_tool import config, host
from prk_tools.hashline import Session


def assemble_files(ctx):
    ctx._options = config(__package__)
    def execute(name, args):
        if name == "write":
            host.trace("write", args["path"])
        return host.file_call(name, **args)

    ctx._session = Session(execute=execute, **ctx._options)
