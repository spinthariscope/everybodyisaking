# The Greenlands • Windows launcher

See [START-HERE.txt](START-HERE.txt) for the publisher and player flow.
To rebuild the tools on Windows, install Go 1.26.6 or newer and run
`BuildTools.cmd`. Only the launcher developer needs Go. No third-party modules.
Run `go test ./...` for the portable archive and update tests.

The publisher invokes Unreal Automation Tool with the project selected on
your PC. It uses the Development configuration to support UE's map and LAN
command-line URLs for family testing. Distribute only game content you have
permission to publish. Keep sessions on a trusted network.

The updater expects a published GitHub latest release with a tag formatted
`greenlands-YYYYMMDD-HHMMSS` in UTC and one `EverybodyIsAKing-Win64.zip`
under 2 GiB, with the Unreal bootstrap EXE at the archive root.
It checks the HTTPS release metadata, size and SHA-256 digest, extracts
through a confined directory, checks the runtime layout, and then swaps
the installation pointer. The archive may expand to at most 12 GiB.
The previous build is retained. Integrity is relative to the GitHub release,
with no independent publisher signature. Anyone with release permissions
can distribute executable code to players. Do not reuse this repository's
latest release slot for unrelated downloads.
