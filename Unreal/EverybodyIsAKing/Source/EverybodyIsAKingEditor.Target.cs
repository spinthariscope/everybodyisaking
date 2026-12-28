using UnrealBuildTool;

public class EverybodyIsAKingEditorTarget : TargetRules
{
    public EverybodyIsAKingEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Crown");
    }
}
