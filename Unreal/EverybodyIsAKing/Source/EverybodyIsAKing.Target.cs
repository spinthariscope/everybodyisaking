using UnrealBuildTool;

public class EverybodyIsAKingTarget : TargetRules
{
    public EverybodyIsAKingTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Crown");
    }
}
