#pragma once
// Portable server rules. East, north and up are in metres. One step is 50 ms.
#include <algorithm>
#include <array>
#include <cmath>
#include <vector>
#include <utility>
namespace Realm
{
constexpr float Dt = .05f;
struct Point
{
    float x = 0, y = 0;
    Point operator+(Point p) const { return {x + p.x, y + p.y}; }
    Point operator-(Point p) const { return {x - p.x, y - p.y}; }
    Point operator*(float f) const { return {x * f, y * f}; }
    float len() const { return std::sqrt(x * x + y * y); }
    Point limit(float r) const { return *this * (r / std::max(r, len())); }
};
inline Point bound(Point p)
{
    return {std::clamp(p.x, -30.f, 30.f), std::clamp(p.y, -23.f, 310.f)};
}
inline bool wet(Point p)
{
    return std::abs(p.y) < 5 && std::abs(p.x) > 2.7f;
}
inline float ground(Point p)
{
    if (wet(p))
        return -.48f;
    return std::clamp((-p.y - 5.f) * .21f, 0.f, 2.7f);
}
inline Point aimAt(Point p, Point a)
{
    return p + (bound(a) - p).limit(15);
}
constexpr Point Sites[] = {{0, 10},   {-18, 47}, {18, 47}, {0, 87}, {-18, 145},
                           {18, 145}, {0, 207},  {0, 260}, {0, 304}};
constexpr Point Posts[] = {{-25, 69}, {25, 69}, {-25, 170}, {25, 170}, {-24, 242}, {24, 242}};
constexpr Point Loot[] = {{-5, -13},  {7, 9},    {-26, 32},  {-24, 60}, {27, 41},  {24, 64},
                          {-27, 128}, {26, 151}, {-13, 182}, {27, 238}, {-28, 270}};
constexpr Point Camps[] = {{4, 20}, {4, 73}, {4, 110}, {4, 190}, {4, 228}, {4, 279}};
constexpr int CampGate[] = {0, 3, 4, 6, 7, 8};
constexpr const char *Names[] = {"Bandit Bridge", "Whispering Woods", "Windmill Village",
                                 "Baron Bonk",    "Mushroom Marsh",   "Cheese Ridge",
                                 "Duke Dumpling", "Iron Gate",        "Black Knight"};
constexpr const char *PostsText[] = {"Forge", "Range", "Infirmary", "Powder Mill", "Barracks", "Bell Tower"};
constexpr const char *Patrols[] = {"Sir Runsalot",        "General Pancake", "Duke of Ducks",  "Lord Plunger",
                                   "Captain Catastrophe", "Tax Goose",       "Sir Cumference", "Me the Third"};
enum Kind
{
    King,
    Knight,
    Wizard,
    Jester,
    Chef,
    Cheese,
    Bandit,
    Archer,
    Shield,
    Bomber,
    Baron,
    Duke,
    BlackKnight,
    Officer
};
constexpr int Health[] = {170, 85, 36, 52, 46, 48, 42, 32, 68, 38, 230, 290, 410, 105};
enum Command
{
    Plant = 1,
    Throw,
    Recall,
    Perk,
    Buy,
    Feast,
    Launch,
    Restart
};
struct Unit
{
    Kind kind = King;
    int side = 0, group = 0;
    Point at, velocity, formation;
    float hp = 0, delay = 0, down = 0, air = 0, hit = 0, face = 0;
    bool live() const { return hp > 0; }
};
struct Army
{
    bool joined = false, swing = false;
    Point move, flag, from, to;
    int mode = 0, perk = 0, gold = 0, bought = -1, fed = -1;
    float flight = 0, regroup = 0, idle = 0, rest = 0;
    Unit king;
};
struct Shot
{
    Point from, to;
    float left, total, power;
    int side;
    Kind kind;
};
struct Session
{
    std::array<Army, 4> teams{};
    std::vector<Unit> men;
    std::vector<Shot> shots;
    int cleared = 0, opened = 0, posts = 0, merchant = -1, kills = 0, dispatch = 0;
    int remaining[9] = {};
    int progress[6] = {};
    float clock = 0, nextPatrol = 0, catapult = 0;
    bool freed = false;
    bool done(int i) const { return (cleared & (1 << i)) != 0; }
    bool ready(int i) const
    {
        switch (i)
        {
        case 0:
            return true;
        case 1:
        case 2:
            return done(0);
        case 3:
            return done(1) || done(2);
        case 4:
        case 5:
            return done(3);
        case 6:
            return done(4) || done(5);
        default:
            return done(i - 1);
        }
    }
    int goal() const
    {
        for (int i : {8, 7, 6, 4, 3, 1, 0})
            if (ready(i))
                return i;
        return 0;
    }
    Point cart() const { return merchant < 0 ? Point{-6, -15} : Camps[merchant] + Point{-8, 0}; }
    Point home() const { return merchant < 0 ? Point{0, -16} : Camps[merchant]; }
    static Unit make(Kind k, int side, Point p, int group)
    {
        Unit u;
        u.kind = k;
        u.side = side;
        u.group = group;
        u.at = p;
        u.hp = float(Health[k]);
        return u;
    }
    Session()
    {
        men.reserve(160);
        for (int i = 0; i < 9; ++i)
        {
            int count = i == 0 ? 5 : (i >= 7 ? 6 : 5);
            for (int j = 0; j < count; ++j)
            {
                Kind k = (j == 1) ? Archer : (j == 2) ? Shield : (j == 3 && i > 0) ? Bomber : Bandit;
                if (j == 0)
                {
                    if (i == 3)
                        k = Baron;
                    if (i == 6)
                        k = Duke;
                    if (i == 8)
                        k = BlackKnight;
                }
                men.push_back(make(k, -1, Sites[i] + Point{float((j % 3) - 1) * 2, float(j / 3) * 2}, i));
                men.back().formation = men.back().at - Sites[i];
                ++remaining[i];
            }
        }
    }
    void recruit(int s, Kind k)
    {
        int n = 0;
        for (auto &u : men)
            if (u.side == s)
                ++n;
        men.push_back(make(k, s, teams[s].king.at + Point{float(n % 5 - 2) * 1.15f, -1.8f - float(n / 5)}, n));
    }
    void join(int s)
    {
        auto &a = teams[s];
        if (a.joined)
            return;
        a = Army{};
        a.joined = true;
        a.flag = home() + Point{float(s) * 1.6f - 2, 0};
        a.king = make(King, s, a.flag, 0);
        for (Kind k : {Knight, Wizard, Jester, Chef, Cheese})
            recruit(s, k);
    }
    void leave(int s)
    {
        teams[s] = Army{};
        std::erase_if(men, [s](const Unit &u) { return u.side == s; });
        std::erase_if(shots, [s](const Shot &b) { return b.side == s; });
    }
    void pay(int amount)
    {
        for (auto &a : teams)
            if (a.joined)
                a.gold += amount;
    }
    void advance(int i)
    {
        cleared |= 1 << i;
        pay(10);
        while (merchant < 5 && ready(CampGate[merchant + 1]))
            ++merchant;
        if (i == 0)
            nextPatrol = clock + 18;
    }
    void hurt(Unit &u, float damage, Point origin, float push = 0)
    {
        if (!u.live())
            return;
        if (u.kind == Knight)
            damage *= .65f;
        if (u.kind == Shield)
            damage *= .62f;
        if (u.side >= 0 && teams[u.side].perk == 0)
            damage *= .75f;
        u.hp = std::max(0.f, u.hp - damage);
        u.hit = .15f;
        if (push > 0)
        {
            u.air = .55f;
            u.velocity = (u.at - origin).limit(1) * push;
        }
        if (!u.live())
        {
            u.down = 0;
            if (u.side < 0)
            {
                if (++kills == 1)
                    pay(10);
                if (u.kind == Officer)
                    pay(u.group == 14 ? 30 : 10);
                if (u.group < 9 && --remaining[u.group] == 0)
                    advance(u.group);
            }
            else if (u.kind == King)
            {
                auto &a = teams[u.side];
                a.mode = 0;
                a.flag = u.at;
                a.flight = 0;
            }
        }
    }
    void order(int s, int cmd, Point p = {})
    {
        auto &a = teams[s];
        if (!a.joined)
            return;
        if (cmd == Restart && s == 0 && done(8))
        {
            Session fresh;
            for (int i = 0; i < 4; ++i)
                if (teams[i].joined)
                    fresh.join(i);
            *this = std::move(fresh);
            return;
        }
        if (!a.king.live() || done(8))
            return;
        auto pos = a.king.at;
        if (cmd == Recall || (cmd == Plant && a.mode))
        {
            a.mode = 0;
            a.flight = 0;
            a.flag = pos;
            a.regroup = 1.25f;
        }
        else if (cmd == Plant)
        {
            a.mode = 1;
            a.flag = pos;
            a.regroup = 0;
        }
        else if (cmd == Throw)
        {
            a.mode = 2;
            a.from = pos;
            a.to = aimAt(pos, p);
            a.flag = pos;
            a.flight = .65f;
            a.regroup = 0;
        }
        else if (cmd == Perk)
            a.perk = (a.perk + 1) % 3;
        else if (cmd == Launch && catapult <= 0 && (pos - Point{5, -8}).len() < 4)
        {
            catapult = 5;
            each([](Unit &u) {
                if ((u.at - Point{5, -8}).len() < 4)
                {
                    u.velocity = {-4.5f, 18};
                    u.air = 1.15f;
                }
            });
        }
        else if ((cart() - pos).len() < 5)
        {
            if (cmd == Buy && a.gold >= 10 && a.bought != merchant + 1)
            {
                a.bought = merchant + 1;
                a.gold -= 10;
                recruit(s, Kind(1 + ((merchant + 1) % 5)));
            }
            else if (cmd == Feast && a.gold >= 10 && a.fed != merchant + 1)
            {
                a.fed = merchant + 1;
                a.gold -= 10;
                each([s](Unit &u) {
                    if (u.side == s && u.live())
                        u.hp = float(Health[u.kind]);
                });
            }
        }
    }
    template <class Func> void each(Func f)
    {
        for (auto &a : teams)
            if (a.joined)
                f(a.king);
        for (auto &u : men)
            f(u);
    }
    void walk(Unit &u, Point goalPos, float speed)
    {
        auto v = goalPos - u.at;
        if (v.len() > .02f)
            u.face = std::atan2(v.x, v.y);
        u.at = bound(u.at + v.limit(speed * Dt * (wet(u.at) ? .36f : 1.f)));
    }
    void explore()
    {
        for (int s = 0; s < 4; ++s)
        {
            auto &a = teams[s];
            if (!a.joined || !a.king.live())
                continue;
            for (int i = 0; i < 11; ++i)
                if (!(opened & (1 << i)) && (a.king.at - Loot[i]).len() < 2.4f)
                {
                    opened |= 1 << i;
                    pay(10);
                }
            if (!freed && (a.king.at - Point{26, 55}).len() < 3)
            {
                freed = true;
                recruit(s, Jester);
                pay(10);
            }
        }
        for (int i = 0; i < 6; ++i)
        {
            if ((posts & (1 << i)) || !done(i < 2 ? 0 : i < 4 ? 3 : 6))
                continue;
            bool guarding = false, occupied = false;
            for (auto &a : teams)
                if (a.joined && a.mode == 1 && (a.flag - Posts[i]).len() < 4)
                    guarding = true;
            for (auto &u : men)
                if (u.side < 0 && u.live() && (u.at - Posts[i]).len() < 4)
                    occupied = true;
            if (!guarding)
                progress[i] = 0;
            else if (!occupied && ++progress[i] >= 100)
            {
                posts |= 1 << i;
                pay(10);
                for (auto &u : men)
                    if (u.side < 0 && ((i == 1 && u.group == 3 && u.kind == Archer) ||
                                       (i == 3 && u.group == 6 && u.kind == Bomber) ||
                                       (i == 4 && u.group == 7 && u.kind == Shield) ||
                                       (i == 5 && u.group == 8 && u.kind != BlackKnight)))
                        hurt(u, 9999, Posts[i]);
            }
        }
    }
    void fight(Unit &u)
    {
        const bool foe = u.side < 0;
        if (foe && u.group < 9 && !ready(u.group))
            return;
        auto &a = teams[foe ? 0 : u.side];
        Point anchor = foe ? u.at : a.flag;
        if (foe && u.group < 9)
            anchor = Sites[u.group];
        bool hero = u.kind == King;
        if (hero)
        {
            walk(u, u.at + a.move.limit(1), 7);
            if (!a.mode)
                a.flag = u.at;
            if (!a.swing)
                return;
            anchor = u.at;
        }
        if (foe && u.group >= 9)
        {
            float nearDist = 1000;
            for (auto &team : teams)
                if (team.joined && team.king.live() && (team.king.at - u.at).len() < nearDist)
                {
                    anchor = team.king.at;
                    nearDist = (anchor - u.at).len();
                }
            if (u.group == 14 && nearDist < 10)
                anchor = bound(u.at + (u.at - anchor).limit(1) * 8);
        }
        bool heal = u.kind == Chef;
        float range = heal                                                                             ? 9
                      : (u.kind == Wizard || u.kind == Archer || u.kind == Cheese || u.kind == Bomber) ? 8
                      : hero                                                                           ? 3
                                                                                                       : 2;
        float radius = foe ? 16 : hero ? 3 : a.mode == 2 ? 11 : a.mode == 1 ? 6 : 5;
        Unit *victim = nullptr;
        float best = 1000;
        each([&](Unit &v) {
            if (!v.live() || (&u == &v) || ((v.side < 0) == foe) != heal)
                return;
            if (v.side < 0 && v.group < 9 && !ready(v.group))
                return;
            if ((v.at - anchor).len() > radius)
                return;
            if (foe && (v.at - u.at).len() > 15)
                return;
            float score = (v.at - u.at).len();
            if (heal)
            {
                if (v.hp >= Health[v.kind])
                    return;
                score = v.hp / Health[v.kind];
            }
            else if (foe && v.kind == Knight)
                score -= 2;
            if (score < best)
            {
                best = score;
                victim = &v;
            }
        });
        if (!foe && !hero && a.regroup > 0)
            victim = nullptr;
        float speed = foe ? (u.group >= 9 ? 3.35f : 2.7f) : a.perk == 2 ? 9.f : 7.2f;
        if (!victim)
        {
            if (!hero)
            {
                Point offset = {float(u.group % 5 - 2) * 1.24f, -1.8f - float(u.group % 12 / 5) * 1.45f};
                if (foe)
                    offset = u.formation;
                else
                    offset.x += float(u.side) * .38f;
                walk(u, anchor + offset, speed);
            }
            return;
        }
        auto delta = victim->at - u.at;
        if (delta.len() > range)
        {
            if (!hero)
                walk(u, victim->at, speed);
            return;
        }
        u.face = std::atan2(delta.x, delta.y);
        if (u.delay > 0)
            return;
        const bool boss = u.kind >= Baron && u.kind <= BlackKnight;
        u.delay = hero ? .43f : boss ? 2.f : foe ? 1.5f : heal ? 1.2f : 1.f;
        float power = hero ? 27 : boss ? 24 : foe ? 10 : u.kind == Jester ? 22 : 16;
        if (!foe)
        {
            if (a.perk == 1)
                power *= 1.25f;
            if ((posts & 1) && range <= 3)
                power *= 1.2f;
        }
        if (range > 3 || boss || u.kind == Jester)
        {
            float duration = boss ? .95f : .4f;
            shots.push_back({u.at, victim->at, duration, duration, power, u.side, u.kind});
            if (u.kind == Jester)
            {
                u.air = .4f;
                u.velocity = delta * 2.5f;
            }
        }
        else
            hurt(*victim, power, u.at, hero ? 3 : 0);
    }
    Point logPoint() const { return {-18, 47 + std::sin(clock * .91f) * 7}; }
    void step()
    {
        if (done(8))
            return;
        clock += Dt;
        catapult -= Dt;
        if (nextPatrol > 0 && clock >= nextPatrol)
        {
            nextPatrol = clock + 60;
            std::erase_if(men, [](const Unit &u) { return u.side < 0 && u.group >= 9 && !u.live(); });
            int active = 0;
            for (auto &u : men)
                if (u.side < 0 && u.group >= 9)
                    ++active;
            if (active < 8)
            {
                int id = dispatch++ % 8;
                Point p = home() + Point{id % 2 ? 16.f : -16.f, 8};
                for (int i = 0; i < (id == 6 ? 8 : 4); ++i)
                    men.push_back(make(i == 0 ? Officer : Kind(Bandit + (i + id) % 4), -1,
                                       p + Point{float(i % 4), float(i / 4)}, 9 + id));
            }
        }
        for (auto &a : teams)
            if (a.joined)
            {
                a.regroup -= Dt;
                if ((a.idle += Dt) > .4f)
                {
                    a.move = {};
                    a.swing = false;
                }
                if (a.flight > 0)
                {
                    a.flight = std::max(0.f, a.flight - Dt);
                    a.flag = a.from + (a.to - a.from) * (1 - a.flight / .65f);
                }
                bool camp = false;
                for (int i = 0; i <= merchant; ++i)
                    if ((a.king.at - Camps[i]).len() < 4)
                        camp = true;
                a.rest = camp ? a.rest + Dt : 0;
            }
        explore();
        each([&](Unit &u) {
            u.delay -= Dt;
            u.hit -= Dt;
            if (!u.live())
            {
                if (u.side < 0)
                    return;
                auto &a = teams[u.side];
                bool rescue = false;
                for (auto &k : teams)
                    if (k.joined && k.king.live() &&
                        (u.kind == King ? (k.king.at - u.at).len() < 3 : k.mode == 1 && (k.flag - u.at).len() < 6))
                        rescue = true;
                u.down = rescue || u.kind == King ? u.down + Dt : 0;
                if (u.kind == King)
                {
                    if (rescue || u.down >= 6)
                    {
                        if (!rescue)
                            u.at = home();
                        u.hp = 120;
                        a.flag = u.at;
                    }
                }
                else if (a.rest >= 2 || u.down >= ((posts & 4) ? 1.f : 2.f))
                {
                    if (a.rest >= 2)
                        u.at = a.king.at;
                    u.hp = Health[u.kind] * (a.rest >= 2 ? 1.f : .6f);
                }
                return;
            }
            if (u.air > 0)
            {
                u.air -= Dt;
                u.at = bound(u.at + u.velocity * Dt);
                if (u.kind == King && !teams[u.side].mode)
                    teams[u.side].flag = u.at;
                return;
            }
            // Crossing hazards toss both sides. Locked camps remain undisturbed.
            if (u.side >= 0 || u.group >= 9 || ready(u.group))
            {
                Point d = u.at - logPoint();
                if (std::abs(d.x) < 4 && std::abs(d.y) < .71f)
                {
                    u.air = .64f;
                    u.velocity = {d.x >= 0 ? 5.f : -5.f, std::cos(clock * .91f) * 10};
                    return;
                }
                Point blade = u.at - Point{20, 44.13f};
                if (std::abs(blade.y) < .77f && std::abs(blade.x) < 2.65f &&
                    std::abs(std::sin(clock * 2.86234f)) < .18f)
                {
                    u.air = .74f;
                    u.velocity = {-9, 4};
                    return;
                }
            }
            fight(u);
        });
        for (auto &b : shots)
        {
            b.left -= Dt;
            if (b.left > 0)
                continue;
            each([&](Unit &v) {
                if (!v.live() || (v.side < 0 && v.group < 9 && !ready(v.group)))
                    return;
                float r = b.kind >= Baron ? 4 : b.kind == Archer ? 1.6f : 2.8f;
                if ((v.at - b.to).len() > r)
                    return;
                if (b.kind == Chef)
                {
                    if (v.side >= 0)
                        v.hp = std::min(float(Health[v.kind]), v.hp + 15);
                    return;
                }
                bool same = (b.side < 0) == (v.side < 0);
                if (!same || b.kind == Cheese || b.kind == Bomber)
                    hurt(v, same ? 0 : b.power, b.from, b.kind == Archer || b.kind == Wizard ? 0 : 6);
            });
        }
        std::erase_if(shots, [](const Shot &b) { return b.left <= 0; });
    }
};
} // namespace Realm
