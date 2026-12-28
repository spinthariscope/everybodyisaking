#include "Green.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/Canvas.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
enum Form
{
    Box,
    Ball,
    Drum,
    Peak
};
enum Hue
{
    Ink,
    Snow,
    Gold,
    Blue,
    Rose,
    Jade,
    Purple,
    Red,
    Grass,
    Meadow,
    Path,
    Water,
    Wood,
    Bark,
    Pine,
    Skin,
    Metal,
    Mint,
    Orange,
    Black
};
const FColor Palette[] = {{30, 36, 57},    {255, 244, 209}, {255, 196, 39}, {44, 110, 255}, {250, 71, 137},
                          {0, 174, 136},   {162, 86, 246},  {203, 48, 48},  {112, 174, 77}, {147, 194, 79},
                          {230, 188, 114}, {43, 166, 209},  {170, 99, 45},  {94, 57, 47},   {30, 119, 91},
                          {255, 180, 120}, {150, 173, 193}, {72, 255, 230}, {255, 121, 27}, {28, 19, 37}};
FLinearColor Dye(int i)
{
    return FLinearColor::FromSRGBColor(Palette[i]);
}
int TeamHue(int team)
{
    return team < 0 ? Red : Blue + team;
}
FVector Land(Realm::Point p)
{
    return {p.y * 100, p.x * 100, Realm::ground(p) * 100};
}
const TCHAR *Perks[] = {TEXT("Fortress"), TEXT("Valor"), TEXT("Swift")};
const TCHAR *Modes[] = {TEXT("Carried"), TEXT("Guard"), TEXT("Charge")};
const TCHAR *Recruits[] = {TEXT("Knight"), TEXT("Wizard"), TEXT("Jester"), TEXT("Chef"), TEXT("Cheesemonger")};
} // namespace
AGreenHud::AGreenHud()
{
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cylinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cone(TEXT("/Engine/BasicShapes/Cone.Cone"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> ColorMat(
        TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    Shapes.Add(Cube.Object);
    Shapes.Add(Sphere.Object);
    Shapes.Add(Cylinder.Object);
    Shapes.Add(Cone.Object);
    Paint = ColorMat.Object;
}
void AGreenHud::Piece(int Shape, int Color, FVector Pos, FVector Size, FRotator Tilt)
{
    Batches.FindOrAdd(Shape * 32 + Color).Emplace(Tilt, Pos, Size * .01);
}
void AGreenHud::Flush(bool Fixed)
{
    for (auto &Pair : Batches)
    {
        int id = Pair.Key + (Fixed ? 256 : 0);
        auto &Group = Groups.FindOrAdd(id);
        if (!Group)
        {
            Group = NewObject<UInstancedStaticMeshComponent>(Stage);
            Group->SetMobility(EComponentMobility::Movable);
            Group->SetStaticMesh(Shapes[Pair.Key / 32]);
            Group->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Group->SetCanEverAffectNavigation(false);
            Group->SetCastShadow(Fixed);
            if (Paint)
            {
                auto *MID = UMaterialInstanceDynamic::Create(Paint, Group);
                MID->SetVectorParameterValue(TEXT("Color"), Dye(Pair.Key % 32));
                MID->SetVectorParameterValue(TEXT("BaseColor"), Dye(Pair.Key % 32));
                Group->SetMaterial(0, MID);
            }
            Group->RegisterComponent();
        }
        auto &Transforms = Pair.Value;
        if (Group->GetInstanceCount() != Transforms.Num())
        {
            Group->ClearInstances();
            if (!Transforms.IsEmpty())
                Group->AddInstances(Transforms, false, true, false);
        }
        else if (!Transforms.IsEmpty())
            Group->BatchUpdateInstancesTransforms(0, Transforms, true, true, true);
        Transforms.Reset();
    }
    if (Fixed)
        Batches.Reset();
}
void AGreenHud::Pennant(FVector p, int c, float h)
{
    Piece(Drum, Wood, p + FVector(0, 0, h / 2), {7, 7, h});
    Piece(Ball, Gold, p + FVector(0, 0, h), {17, 17, 17});
    Piece(Box, c, p + FVector(0, 43, h - 39), {7, 84, 59});
    Piece(Box, Snow, p + FVector(-5, 42, h - 39), {3, 23, 23}, FRotator(0, 0, 45));
}
void AGreenHud::Circle(FVector p, float r, int c, int steps)
{
    for (int i = 0; i < steps; i++)
    {
        float angle = 360.f * i / steps;
        auto v = FRotator(0, angle, 0).Vector() * r + p;
        v.Z = Realm::ground({float(v.Y / 100), float(v.X / 100)}) * 100 + 9;
        Piece(Box, c, v, {9, 4.6 * r / steps, 5}, FRotator(0, angle, 0));
    }
}
void AGreenHud::BuildLand()
{
    Stage = GetWorld()->SpawnActor<AActor>();
    auto *Root = NewObject<USceneComponent>(Stage);
    Stage->SetRootComponent(Root);
    Root->RegisterComponent();
    auto sun = [&](FRotator dir, float power, bool shadows) {
        auto *L = NewObject<UDirectionalLightComponent>(Stage);
        L->SetMobility(EComponentMobility::Movable);
        L->SetWorldRotation(dir);
        L->SetIntensity(power);
        L->SetCastShadows(shadows);
        L->RegisterComponent();
    };
    sun(FRotator(-55, 35, 0), 3.6f, true);
    sun(FRotator(-24, -138, 0), 1.6f, false);
    FRandomStream randStream(712);
    Piece(Box, Water, {0, 0, -89}, {1050, 40000, 100});
    for (int y = -48; y <= 335; y++)
    {
        if (y >= -5 && y < 5)
            continue;
        float mid = y + .5f;
        FVector p = Land({0, mid});
        float slope = (mid < -5 && mid > -18) ? -11.86f : 0;
        Piece(Box, (y / 9) % 2 == 0 ? Meadow : Grass, p - FVector(0, 0, 80), {105, 26000, 160},
              FRotator(slope, 0, 0));
        float fork = FMath::Max(FMath::Clamp((35.f - FMath::Abs(mid - 47)) / 22, 0.f, 1.f),
                                FMath::Clamp((40.f - FMath::Abs(mid - 150)) / 24, 0.f, 1.f));
        for (int side : {-1, 1})
        {
            if (side == 1 && fork == 0)
                continue;
            Piece(Box, Path, p + FVector(0, side * fork * 1800, 2), {106, 560, 5}, FRotator(slope, 0, 0));
        }
        for (int sign : {-1, 1})
        {
            float east = sign * randStream.FRandRange(31, 52);
            auto t = Land({east, mid});
            float h = randStream.FRandRange(260, 650);
            Piece(Drum, Bark, t + FVector(0, 0, 85), {55, 55, 170});
            for (int j = 0; j < 3; j++)
                Piece(Peak, j == 1 ? Jade : Pine, t + FVector(0, 0, 135 + h * .23 * j),
                      {h * (.69 - .13 * j), h * (.69 - .13 * j), h * .62});
            if (y % 3 == 0)
            {
                float d = sign * randStream.FRandRange(6, 28);
                auto rock = Land({d, mid});
                if (FMath::Abs(FMath::Abs(d) - 18 * fork) > 4)
                    Piece(Ball, (y % 2 == 0) ? Snow : Gold, rock + FVector(0, 0, 13), {22, 22, 25});
            }
        }
    }
    for (int i = -10; i < 10; i++)
    {
        Piece(Box, i % 2 ? Path : Wood, {i * 50. + 25, 0, -10}, {48, 540, 26});
        for (int s : {-1, 1})
            if (i % 3 == 0)
                Piece(Drum, Bark, {i * 50., s * 257., 27}, {22, 22, 118});
    }
    for (int s : {-1, 1})
    {
        Piece(Box, Wood, {0, s * 257., 69}, {1010, 12, 15});
        for (float y : {-510.f, 510.f})
            Pennant({y, s * 270., 0}, Red, 250);
    }
    for (int i = 0; i < 22; ++i)
    {
        FVector t = Land({float(-8 - (i * 11) % 21), float(28 + (i * 7) % 39)});
        if (FMath::Abs(t.Y + 1800) < 430)
            continue;
        Piece(Drum, Bark, t + FVector(0, 0, 94), {55, 55, 188});
        Piece(Peak, Pine, t + FVector(0, 0, 250), {297, 297, 325});
        Piece(Peak, Jade, t + FVector(0, 0, 385), {214, 214, 287});
    }
    for (int j = 0; j < 6; ++j)
    {
        FVector p = Land({float(10 + j % 3 * 8), float(37 + j / 3 * 21)});
        Piece(Box, Snow, p + FVector(0, 0, 120), {360, 370, 240});
        Piece(Peak, Red, p + FVector(0, 0, 340), {590, 590, 230});
        Piece(Box, Bark, p + FVector(-182, 0, 67), {12, 98, 134});
        Piece(Box, Gold, p + FVector(-186, 112, 129), {11, 65, 66});
    }
    for (int j = 0; j < 22; j++)
    {
        auto p = Land({float(-8 - j % 4 * 6), float(123 + j * 2)});
        Piece(Drum, Snow, p + FVector(0, 0, 60), {60, 60, 120});
        Piece(Ball, j % 2 ? Rose : Red, p + FVector(0, 0, 120), {171, 171, 94});
        Piece(Ball, Gold, Land({-float(p.Y / 100), float(p.X / 100)}) + FVector(0, 0, 54), {133, 143, 116});
    }
    for (int s : {-1, 1})
    {
        FVector tower(31200, s * 734, 0);
        Piece(Drum, Metal, tower + FVector(0, 0, 490), {490, 490, 980});
        Piece(Peak, Ink, tower + FVector(0, 0, 1150), {604, 604, 440});
        Pennant(tower + FVector(0, 0, 1340), Red, 250);
        Piece(Box, Ink, {31200, s * 490., 270}, {305, 615, 540});
    }
    Piece(Box, Wood, Land({5, -8}) + FVector(0, 0, 55), {340, 195, 65}, FRotator(24, 0, 0));
    for (int s : {-1, 1})
        Piece(Ball, Bark, Land({5, -8}) + FVector(0, s * 97, 45), {90, 30, 90});
    Flush(true);
}
void AGreenHud::Soldier(const FGreenMark &m, FVector p, float time)
{
    int k = m.Kind, c = TeamHue(m.Team);
    if (!m.Life)
    {
        Piece(Ball, k == 0 ? Gold : Metal, p + FVector(0, 0, 25), {62, 62, 44});
        return;
    }
    const float scale = k == 0 ? 1.08f : k >= 10 && k <= 12 ? 1.65f : k == 13 ? 1.26f : .85f;
    FRotator rot(0, m.Angle, 0);
    auto part = [&](int f, int color, FVector q, FVector size) {
        Piece(f, color, p + rot.RotateVector(q * scale), size * scale, rot);
    };
    Piece(Drum, Ink, p + FVector(0, 0, 5), {65 * scale, 65 * scale, 4});
    part(Box, (m.Data & 1024) ? Snow : c, {0, 0, 62}, {46, 52, 59});
    part(Box, Gold, {0, 0, 50}, {49, 55, 8});
    part(Ball, Skin, {0, 0, 112}, {65, 65, 61});
    for (int sign : {-1, 1})
    {
        part(Box, Ink, {4, sign * 15., 20}, {31, 21, 31});
        part(Ball, Black, {29, sign * 12., 115}, {9, 8, 11});
    }
    part(Box, c, {-29, 0, 65}, {8, 63, 69});
    if (k == 0 || k == 12 || k == 13)
    {
        part(Drum, Gold, {0, 0, 140}, {71, 71, 19});
        for (int j = -1; j <= 1; j++)
            part(Box, Gold, {21, j * 21., 157}, {15, 11, 26});
        part(Box, Red, {30, 0, 151}, {8, 9, 12});
    }
    else if (k == 2 || k == 7)
    {
        part(Peak, k == 2 ? Purple : Pine, {0, 0, 164}, {91, 91, 78});
        part(Drum, c, {0, 0, 133}, {94, 94, 6});
    }
    else if (k == 4)
    {
        for (int j = -1; j <= 1; j++)
            part(Ball, Snow, {0, j * 20., 149}, {50, 41, 57});
    }
    else if (k == 3)
    {
        for (int j : {-1, 1})
        {
            part(Ball, j == 1 ? Rose : Purple, {0, j * 23., 143}, {47, 56, 40});
            part(Ball, Gold, {0, j * 49., 138}, {17, 17, 17});
        }
    }
    else
        part(Ball, k == 9 ? Orange : k == 5 ? Gold : Metal, {0, 0, 134}, {76, 76, 42});
    if (k == 1 || k == 8)
        part(Box, Metal, {23, -40, 71}, {20, 49, 83});
    if (k == 4 || k == 5)
        part(Ball, k == 4 ? Wood : Gold, {25, 39, 66}, {k == 4 ? 53. : 24., 53, 56});
    else
    {
        part(Box, k == 2 ? Wood : Snow, {16, 40, 83 + 5 * FMath::Sin(time * 4)}, {11, 10, 99});
        if (k == 3 || k >= 10)
            part(Box, Metal, {16, 40, 132}, {60, 37, 35});
        if (k == 2)
            part(Ball, Mint, {16, 40, 140}, {30, 30, 30});
    }
}
void AGreenHud::DrawHUD()
{
    Super::DrawHUD();
    auto *S = GetWorld()->GetGameState<AGreenState>();
    auto *P = PlayerOwner ? Cast<ARoyalPawn>(PlayerOwner->GetPawn()) : nullptr;
    if (!S || !P || !Canvas || P->Seat < 0)
        return;
    const auto *king = S->FindMark(0, P->Seat);
    const auto *flag = S->FindMark(20, P->Seat);
    if (!king || !flag)
        return;
    if (!Stage)
        BuildLand();
    const float W = Canvas->SizeX, H = Canvas->SizeY;
    float time = GetWorld()->GetTimeSeconds();
    const float zoom = FMath::Clamp(W / 1360.f, .72f, 1.45f);
    auto label = [&](const FString &txt, float x, float y, int c, float size = 1.2f) {
        DrawText(txt, Dye(c), x, y, nullptr, size * zoom);
    };
    auto panel = [&](float x, float y, float w, float h) {
        DrawRect(FLinearColor(.015f, .023f, .05f, .91f), x, y, w, h);
    };
    auto visible = [&](FVector p) { return FVector::DistSquared2D(p, king->Location) < 4800. * 4800.; };
    auto name = [&](FVector p, const FString &txt, int c) {
        if (p.X < king->Location.X - 1400)
            return;
        const auto screen = Project(p);
        if (screen.Z <= 0 || screen.X < 0 || screen.X > W || screen.Y < 90 * zoom || screen.Y > H - 58 * zoom)
            return;
        float width = 0, height = 0;
        GetTextSize(txt, width, height, nullptr, zoom);
        panel(screen.X - width / 2 - 6, screen.Y - 3, width + 12, height + 6);
        label(txt, screen.X - width / 2, screen.Y, c, 1);
    };
    AverageFrame = FMath::Lerp(AverageFrame, GetWorld()->GetDeltaSeconds(), .08f);
    int living = 0, total = 0, inRange = 0, index = 0;
    const FVector marker = Land(P->Aim);
    for (const auto &m : S->Pieces)
    {
        ++index;
        FVector p = m.Location;
        if (m.Kind < 20)
        {
            if (m.Team == P->Seat && m.Kind)
            {
                ++total;
                if (m.Life)
                    ++living;
            }
            if (m.Team < 0 && FVector::Dist2D(marker, p) <= 1100)
                ++inRange;
            if (!visible(p))
                continue;
            auto &old = LastPositions.FindOrAdd(index, p);
            if (FVector::DistSquared(old, p) > 200 * 200)
                old = p;
            old = FMath::VInterpTo(old, p, GetWorld()->GetDeltaSeconds(), 19);
            Soldier(m, old, time);
            if (m.Kind == 0)
            {
                Circle(p, 67, m.Team == P->Seat ? Gold : TeamHue(m.Team), 16);
                name(p + FVector(0, 0, 214),
                     m.Team == P->Seat ? TEXT("YOU") : FString::Printf(TEXT("KING %d"), m.Team + 1), Gold);
            }
            else if (!m.Life)
                name(p + FVector(0, 0, 75), TEXT("+ Q"), Snow);
            else if (m.Kind >= 10)
            {
                FString title = m.Kind == 13 ? UTF8_TO_TCHAR(Realm::Patrols[(m.Data & 255) - 9])
                                             : UTF8_TO_TCHAR(Realm::Names[m.Data & 255]);
                name(p + FVector(0, 0, 285), title + FString::Printf(TEXT("  %d"), m.Life), Gold);
            }
        }
        else if (m.Kind == 20)
        {
            if (!visible(p))
                continue;
            int mode = m.Data % 4;
            if (mode == 0)
                p += FVector(0, -61, 0);
            Pennant(p, TeamHue(m.Team), 246);
            if (mode)
                Circle(p, mode == 1 ? 600 : 1100, m.Team == P->Seat ? Gold : TeamHue(m.Team), 48);
        }
        else if (m.Kind == 21)
        {
            int c = m.Data == Realm::Chef ? Jade : m.Data == Realm::Cheese ? Gold : m.Team < 0 ? Red : Orange;
            Piece(Ball, c, p, m.Data == Realm::Cheese ? FVector(87, 42, 87) : FVector(37, 37, 37));
        }
        else if (m.Kind == 22)
            Circle(p, m.Data == Realm::Bomber ? 280 : 400, Red, 27);
        else if (m.Kind == 23 && visible(p))
        {
            int c = (S->Posts & (1 << m.Team)) ? Jade : Gold;
            Pennant(p, c, 290);
            Circle(p, 400, c, 26);
            name(p + FVector(0, 0, 345),
                 FString(UTF8_TO_TCHAR(Realm::PostsText[m.Team])) + FString::Printf(TEXT("  %d%%"), m.Data), Snow);
        }
        else if (m.Kind == 24)
        {
            Piece(Box, Wood, p + FVector(0, 0, 76), {178, 311, 116});
            for (int j = -3; j <= 3; j++)
                Piece(Box, j % 2 ? Red : Snow, p + FVector(0, j * 46., 231), {227, 47, 31});
            for (int j : {-1, 1})
            {
                Piece(Drum, Bark, p + FVector(0, j * 137, 156), {14, 14, 140});
                Piece(Ball, Ink, p + FVector(-79, j * 97, 48), {48, 97, 97});
            }
            if (visible(p))
                name(p + FVector(0, 0, 285), TEXT("MERCHANT   M"), Gold);
        }
    }
    for (int i = 0; i < 11; i++)
        if (!(S->Treasures & (1 << i)))
        {
            FVector p = Land(Realm::Loot[i]);
            Piece(Box, Wood, p + FVector(0, 0, 39), {79, 105, 69});
            Piece(Box, Gold, p + FVector(0, 0, 65), {82, 108, 12});
        }
    if (!S->bFreed)
    {
        auto p = Land({26, 55});
        for (int i = -2; i <= 2; i++)
            Piece(Box, Ink, p + FVector(0, i * 34, 74), {10, 10, 148});
        Piece(Box, Wood, p + FVector(0, 0, 145), {110, 174, 15});
        if (visible(p))
            name(p + FVector(0, 0, 200), TEXT("Free the Jester"), Gold);
    }
    for (int i = 0; i <= S->StopIndex; i++)
    {
        auto p = Land(Realm::Camps[i]);
        Circle(p, 400, Jade, 24);
        Piece(Peak, Orange, p + FVector(0, 0, 80), {124, 124, 154 + 16 * FMath::Sin(time * 7)});
        if (visible(p))
            name(p + FVector(0, 0, 195), TEXT("RECOVER"), Snow);
    }
    const auto *hazard = S->FindMark(25, 0);
    float phase = hazard ? hazard->Angle : time;
    if (hazard)
    {
        FVector logCenter = hazard->Location + FVector(0, 0, 54);
        Piece(Drum, Bark, logCenter, {110, 110, 800}, FRotator(0, 0, 90));
        for (int side : {-1, 1})
            Piece(Drum, Path, logCenter + FVector(0, side * 402, 0), {91, 91, 6}, FRotator(0, 0, 90));
    }
    FVector windmill = Land({20, 46});
    Piece(Drum, Snow, windmill + FVector(0, 0, 310), {302, 302, 620});
    Piece(Peak, Red, windmill + FVector(0, 0, 729), {434, 434, 233});
    for (int i = 0; i < 4; ++i)
    {
        FRotator blade(0, 0, 90 * i + phase * 41);
        Piece(Box, Wood, windmill + FVector(-187, 0, 355) + blade.RotateVector(FVector(0, 0, 166)), {23, 49, 320},
              blade);
    }
    Piece(Ball, Gold, windmill + FVector(-200, 0, 355), {73, 73, 73});
    Circle(marker, 1100, Mint, 36);
    Pennant(marker, Mint, 128);
    Flush(false);
    const auto *cart = S->FindMark(24, 0);
    const bool shop = cart && FVector::Dist2D(cart->Location, king->Location) < 500;
    panel(14, 14, 288 * zoom, 90 * zoom);
    DrawRect(Dye(TeamHue(P->Seat)), 14, 14, 6, 90 * zoom);
    label(FString::Printf(TEXT("KING %02d    %d gold"), P->Seat + 1, flag->Life), 28, 20, Gold, 1.45);
    DrawRect(Dye(Black), 28, 20 + 25 * zoom, 247 * zoom, 8 * zoom);
    DrawRect(Dye(Jade), 28, 20 + 25 * zoom, 247 * zoom * king->Life / 170, 8 * zoom);
    label(FString::Printf(TEXT("%d / %d troops    %s"), living, total, Modes[flag->Data % 4]), 28, 20 + 39 * zoom,
          Snow);
    label(FString::Printf(TEXT("%s   |   %d in range"), Perks[flag->Data / 4], inRange), 28, 20 + 60 * zoom, Mint,
          1);
    const int g = FMath::Clamp(S->Goal, 0, 8);
    const bool won = (S->Gates & 256) != 0;
    FString goal = UTF8_TO_TCHAR(Realm::Names[g]);
    if (g == 1)
        goal = TEXT("Woods or Windmill Village");
    if (g == 4)
        goal = TEXT("Marsh or Cheese Ridge");
    panel(W / 2 - 160 * zoom, 14, 320 * zoom, 58 * zoom);
    label(won ? TEXT("THE GREENLANDS ARE YOURS") : goal, W / 2 - 146 * zoom, 19, Gold, 1.35f);
    label(won               ? TEXT("King 1: Enter to play again")
          : king->Life == 0 ? TEXT("Crown rescue in progress")
          : shop            ? TEXT("Merchant nearby   M to shop")
                            : TEXT("Lead your banner north"),
          W / 2 - 146 * zoom, 20 + 26 * zoom, Snow, 1);
    panel(0, H - 42 * zoom, W, 42 * zoom);
    label(TEXT("WASD  Move    Space  Swing    Q  Guard / hold to throw    R  Recall    E  Launch    M  Trade & "
               "perks    G  Map    V  View"),
          16, H - 31 * zoom, Snow, 1);
    if (P->bMenu)
    {
        panel(14, 122 * zoom, 315 * zoom, 116 * zoom);
        label(TEXT("P   Change banner perk"), 28, 132 * zoom, Mint);
        label(shop ? FString::Printf(TEXT("B   Hire %s  /  10 gold"), Recruits[(S->StopIndex + 1) % 5])
                   : TEXT("Approach the striped cart"),
              28, 157 * zoom, Gold);
        label(shop ? TEXT("H   Feast  /  10 gold") : TEXT("Follow M on the map"), 28, 182 * zoom, Snow);
        label(TEXT("One of each per stop    M closes"), 28, 207 * zoom, Snow, 1);
    }
    const float mh = P->bMap ? H * .77f : H * .32f, mw = mh * .48f;
    float x = P->bMap ? W * .5f : W - mw * .5f - 14, y = P->bMap ? H * .13f : 14;
    panel(x - mw * .5f, y, mw, mh);
    auto pin = [&](FVector at, int c, float r) {
        DrawRect(Dye(c), x + at.Y * mw / 7300 - r, y + (32000 - at.X) * mh / 35000 - r, 2 * r, 2 * r);
    };
    if (!P->bMap && AverageFrame > .001f)
    {
        panel(x - mw * .5f, y + mh, mw, 23 * zoom);
        label(FString::Printf(TEXT("%d FPS"), FMath::RoundToInt(1.f / AverageFrame)), x - mw * .5f + 6, y + mh + 2,
              Mint, 1);
    }
    for (int i = 0; i < 9; ++i)
        pin(Land(Realm::Sites[i]), (S->Gates & (1 << i)) ? Jade : Red, 3);
    for (int i = 0; i < 6; ++i)
        pin(Land(Realm::Posts[i]), (S->Posts & (1 << i)) ? Jade : Gold, 2);
    for (auto &m : S->Pieces)
        if (m.Kind == 0 || m.Kind == 13 || m.Kind == 24)
        {
            pin(m.Location, m.Kind == 0 ? TeamHue(m.Team) : m.Kind == 24 ? Snow : Orange, 4);
            if (m.Kind == 0 && m.Team == P->Seat)
                pin(m.Location, Snow, 2);
            if (m.Kind == 24)
                label(TEXT("M"), x + m.Location.Y * mw / 7300 + 4, y + (32000 - m.Location.X) * mh / 35000 - 7,
                      Gold, .8f);
        }
}
