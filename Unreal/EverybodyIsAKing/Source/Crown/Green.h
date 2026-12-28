#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/GameStateBase.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/HUD.h"
#include "Realm.h"
#include "Green.generated.h"

class UInstancedStaticMeshComponent;
class UMaterialInterface;
class UStaticMesh;

USTRUCT()
struct FGreenMark
{
    GENERATED_BODY()
    UPROPERTY() int32 Kind = 0;
    UPROPERTY() int32 Team = 0;
    UPROPERTY() int32 Data = 0;
    UPROPERTY() int32 Life = 0;
    UPROPERTY() FVector Location = FVector::ZeroVector;
    UPROPERTY() float Angle = 0;
};

UCLASS()
class AGreenState : public AGameStateBase
{
    GENERATED_BODY()
  public:
    AGreenState();
    Realm::Session Match;
    float Debt = 0;
    UPROPERTY(Replicated) TArray<FGreenMark> Pieces;
    UPROPERTY(Replicated) int32 Gates = 0;
    UPROPERTY(Replicated) int32 Treasures = 0;
    UPROPERTY(Replicated) int32 Posts = 0;
    UPROPERTY(Replicated) int32 Goal = 0;
    UPROPERTY(Replicated) int32 StopIndex = -1;
    UPROPERTY(Replicated) bool bFreed = false;
    virtual void Tick(float Delta) override;
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty> &OutLifetimeProps) const override;
    const FGreenMark *FindMark(int32 Kind, int32 Seat) const;
};

UCLASS()
class AGreenMode : public AGameModeBase
{
    GENERATED_BODY()
  public:
    AGreenMode();
    virtual void InitGame(const FString &MapName, const FString &Options, FString &ErrorMessage) override;
    TMap<AController *, int32> Seats;
    virtual void HandleStartingNewPlayer_Implementation(APlayerController *PC) override;
    virtual void Logout(AController *Leaving) override;
};

UCLASS()
class ARoyalPawn : public APawn
{
    GENERATED_BODY()
  public:
    ARoyalPawn();
    UPROPERTY(Replicated) int32 Seat = -1;
    bool bWide = false, bMap = false, bMenu = false;
    Realm::Point Aim;
    FVector Focus = FVector::ZeroVector;
    float Hold = -1, SendIn = 0;
    bool bStartedView = false;
    virtual void Tick(float Delta) override;
    virtual void CalcCamera(float DeltaTime, FMinimalViewInfo &View) override;
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty> &OutLifetimeProps) const override;
    UFUNCTION(Server, Unreliable) void Drive(float East, float North, bool Swing);
    UFUNCTION(Server, Reliable) void Command(int32 Action, float East, float North);
};

UCLASS()
class AGreenHud : public AHUD
{
    GENERATED_BODY()
  public:
    AGreenHud();
    virtual void DrawHUD() override;

  private:
    UPROPERTY() TArray<TObjectPtr<UStaticMesh>> Shapes;
    UPROPERTY() TObjectPtr<UMaterialInterface> Paint;
    UPROPERTY() TObjectPtr<AActor> Stage;
    UPROPERTY() TMap<int32, TObjectPtr<UInstancedStaticMeshComponent>> Groups;
    TMap<int32, TArray<FTransform>> Batches;
    float AverageFrame = 0;
    TMap<int32, FVector> LastPositions;
    void Piece(int Shape, int Color, FVector Pos, FVector Size, FRotator Tilt = FRotator::ZeroRotator);
    void BuildLand();
    void Flush(bool Fixed);
    void Soldier(const FGreenMark &Mark, FVector Pos, float Time);
    void Pennant(FVector Pos, int Color, float Height);
    void Circle(FVector Pos, float Radius, int Color, int Steps);
};
