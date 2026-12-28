#include "Green.h"
#include "Camera/CameraTypes.h"
#include "Components/SceneComponent.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Net/UnrealNetwork.h"
#include "InputCoreTypes.h"
#include "GameFramework/PlayerStart.h"

namespace
{
FVector Spot(Realm::Point P, float Alt = 0)
{
    return FVector(100 * P.y, 100 * P.x, 100 * (Realm::ground(P) + Alt));
}
} // namespace
AGreenMode::AGreenMode()
{
    DefaultPawnClass = ARoyalPawn::StaticClass();
    GameStateClass = AGreenState::StaticClass();
    HUDClass = AGreenHud::StaticClass();
}
void AGreenMode::InitGame(const FString &MapName, const FString &Options, FString &ErrorMessage)
{
    Super::InitGame(MapName, Options, ErrorMessage);
    GetWorld()->SpawnActor<APlayerStart>(FVector(-1600, 0, 420), FRotator::ZeroRotator);
}
void AGreenMode::HandleStartingNewPlayer_Implementation(APlayerController *PC)
{
    auto *S = GetWorld()->GetGameState<AGreenState>();
    if (!S || !PC || PC->GetPawn())
        return;
    for (int i = 0; i < 4; ++i)
        if (!S->Match.teams[i].joined)
        {
            RestartPlayerAtTransform(PC, FTransform(FVector(-1600, i * 130, 300)));
            if (auto *P = Cast<ARoyalPawn>(PC->GetPawn()))
            {
                P->Seat = i;
                S->Match.join(i);
                P->ForceNetUpdate();
                Seats.Add(PC, i);
                UE_LOG(LogTemp, Display, TEXT("GREENLANDS_READY seat %d"), i);
            }
            return;
        }
}
void AGreenMode::Logout(AController *Leaving)
{
    int32 Index = -1;
    if (Seats.RemoveAndCopyValue(Leaving, Index))
    {
        if (auto *S = GetWorld()->GetGameState<AGreenState>())
            S->Match.leave(Index);
    }
    Super::Logout(Leaving);
}
AGreenState::AGreenState()
{
    PrimaryActorTick.bCanEverTick = true;
    PrimaryActorTick.bStartWithTickEnabled = true;
    SetNetUpdateFrequency(20);
}
void AGreenState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty> &OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(AGreenState, Pieces);
    DOREPLIFETIME(AGreenState, Gates);
    DOREPLIFETIME(AGreenState, Posts);
    DOREPLIFETIME(AGreenState, Treasures);
    DOREPLIFETIME(AGreenState, Goal);
    DOREPLIFETIME(AGreenState, StopIndex);
    DOREPLIFETIME(AGreenState, bFreed);
}
const FGreenMark *AGreenState::FindMark(int32 K, int32 Seat) const
{
    return Pieces.FindByPredicate([=](const FGreenMark &M) { return M.Kind == K && M.Team == Seat; });
}
void AGreenState::Tick(float Delta)
{
    Super::Tick(Delta);
    if (!HasAuthority())
        return;
    Debt += FMath::Min(Delta, .2f);
    if (Debt < Realm::Dt)
        return;
    while (Debt >= Realm::Dt)
    {
        Match.step();
        Debt -= Realm::Dt;
    }
    Pieces.Reset();
    auto add = [this](int k, int team, int data, int life, FVector pos, float angle = 0) {
        auto &m = Pieces.AddDefaulted_GetRef();
        m.Kind = k;
        m.Team = team;
        m.Data = data;
        m.Life = life;
        m.Location = pos;
        m.Angle = angle;
    };
    Match.each([&](const Realm::Unit &u) {
        if (u.side < 0 && (!u.live() || (u.group < 9 && !Match.ready(u.group))))
            return;
        float lift = u.air > 0 ? u.air * (1.2f - u.air) * 7 : 0;
        add(u.kind, u.side, u.group + (u.hit > 0 ? 1024 : 0), FMath::CeilToInt(u.hp), Spot(u.at, lift),
            FMath::RadiansToDegrees(u.face));
    });
    for (int i = 0; i < 4; i++)
    {
        const auto &a = Match.teams[i];
        if (!a.joined)
            continue;
        const float t = a.flight / .65f;
        add(20, i, a.mode + 4 * a.perk, a.gold, Spot(a.flag, 16 * t * (1 - t)));
    }
    for (const auto &b : Match.shots)
    {
        float t = b.left / b.total;
        add(21, b.side, b.kind, 0, Spot(b.from * t + b.to * (1 - t), 1 + 7 * t * (1 - t)));
        if (b.kind >= Realm::Baron || b.kind == Realm::Bomber)
            add(22, -1, b.kind, 0, Spot(b.to));
    }
    for (int i = 0; i < 6; ++i)
        add(23, i, Match.progress[i], 0, Spot(Realm::Posts[i]));
    add(24, 0, 0, 0, Spot(Match.cart()));
    add(25, 0, 0, 0, Spot(Match.logPoint()), Match.clock);
    Gates = Match.cleared;
    Posts = Match.posts;
    Treasures = Match.opened;
    Goal = Match.goal();
    StopIndex = Match.merchant;
    bFreed = Match.freed;
}

ARoyalPawn::ARoyalPawn()
{
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("ViewRoot")));
    bReplicates = true;
    bAlwaysRelevant = true;
    SetReplicateMovement(false);
    PrimaryActorTick.bCanEverTick = true;
}
void ARoyalPawn::GetLifetimeReplicatedProps(TArray<FLifetimeProperty> &OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(ARoyalPawn, Seat);
}
void ARoyalPawn::Drive_Implementation(float East, float North, bool Swing)
{
    auto *S = GetWorld()->GetGameState<AGreenState>();
    if (!S || Seat < 0 || Seat >= 4 || !FMath::IsFinite(East) || !FMath::IsFinite(North))
        return;
    auto &a = S->Match.teams[Seat];
    a.move = {FMath::Clamp(East, -1.f, 1.f), FMath::Clamp(North, -1.f, 1.f)};
    a.idle = 0;
    a.swing = Swing;
}
void ARoyalPawn::Command_Implementation(int32 Action, float East, float North)
{
    if (Seat < 0 || Seat >= 4 || !FMath::IsFinite(East) || !FMath::IsFinite(North))
        return;
    if (auto *S = GetWorld()->GetGameState<AGreenState>())
        S->Match.order(Seat, Action, {East, North});
}
void ARoyalPawn::CalcCamera(float DeltaTime, FMinimalViewInfo &View)
{
    View.FOV = 67;
    View.Location = Focus + (bWide ? FVector(-1470, 0, 2900) : FVector(-1080, 0, 1270));
    View.Rotation = (Focus + FVector(360, 0, 0) - View.Location).Rotation();
}
void ARoyalPawn::Tick(float Delta)
{
    Super::Tick(Delta);
    auto *PC = Cast<APlayerController>(GetController());
    auto *S = GetWorld()->GetGameState<AGreenState>();
    if (!PC || !PC->IsLocalController() || Seat < 0 || !S)
        return;
    const auto *K = S->FindMark(0, Seat);
    if (!K)
        return;
    if (!bStartedView)
    {
        bStartedView = true;
        Focus = K->Location;
        PC->SetViewTarget(this);
        PC->bShowMouseCursor = true;
        FInputModeGameAndUI Mode;
        Mode.SetHideCursorDuringCapture(false);
        Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
        PC->SetInputMode(Mode);
    }
    Focus = FMath::VInterpTo(Focus, K->Location, Delta, 13);
    FVector start, ray;
    Realm::Point here{float(K->Location.Y / 100), float(K->Location.X / 100)};
    if (PC->DeprojectMousePositionToWorld(start, ray) && ray.Z < -.01)
    {
        double plane = 0;
        for (int i = 0; i < 3; ++i)
        {
            FVector at = start + ray * ((plane - start.Z) / ray.Z);
            Aim = {float(at.Y / 100), float(at.X / 100)};
            plane = Realm::ground(Aim) * 100;
        }
    }
    else
        Aim = here + Realm::Point{0, 12};
    Aim = Realm::aimAt(here, Aim);
    auto pressed = [PC](FKey key) { return PC->WasInputKeyJustPressed(key); };
    auto down = [PC](FKey key) { return PC->IsInputKeyDown(key); };
    auto send = [this](int c) { Command(c, Aim.x, Aim.y); };
    if ((SendIn -= Delta) <= 0)
    {
        SendIn = .04f;
        Drive(float(down(EKeys::D) || down(EKeys::Right)) - float(down(EKeys::A) || down(EKeys::Left)),
              float(down(EKeys::W) || down(EKeys::Up)) - float(down(EKeys::S) || down(EKeys::Down)),
              down(EKeys::SpaceBar) || down(EKeys::LeftMouseButton));
    }
    if (pressed(EKeys::Q))
        Hold = 0;
    if (Hold >= 0)
    {
        if (down(EKeys::Q))
            Hold += Delta;
        else
        {
            send(Hold < .3f ? Realm::Plant : Realm::Throw);
            Hold = -1;
        }
    }
    if (pressed(EKeys::RightMouseButton))
        send(Realm::Throw);
    if (pressed(EKeys::R))
    {
        Hold = -1;
        send(Realm::Recall);
    }
    if (pressed(EKeys::E))
        send(Realm::Launch);
    if (pressed(EKeys::V))
        bWide = !bWide;
    if (pressed(EKeys::G))
        bMap = !bMap;
    if (pressed(EKeys::M))
        bMenu = !bMenu;
    if (bMenu && pressed(EKeys::P))
        send(Realm::Perk);
    if (bMenu && pressed(EKeys::B))
        send(Realm::Buy);
    if (bMenu && pressed(EKeys::H))
        send(Realm::Feast);
    if (pressed(EKeys::Enter))
        send(Realm::Restart);
}
