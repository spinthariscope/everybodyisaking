#include "../Source/Crown/Realm.h"
#include <cassert>
#include <iostream>
using namespace Realm;
int main()
{
    Session a;
    a.join(0);
    a.join(1);
    assert(a.men.size() == 57);
    a.order(0, Throw, {0, 300});
    assert(std::abs((a.teams[0].to - a.teams[0].king.at).len() - 15) < .001);
    for (int n = 0; n < 14; n++)
        a.step();
    assert(a.teams[0].mode == 2 && a.teams[1].mode == 0);
    a.order(0, Recall);
    a.teams[0].king.at = Loot[0];
    a.step();
    a.step();
    assert(a.teams[0].gold == 10 && a.teams[1].gold == 10);
    a.teams[0].king.at = a.cart();
    a.order(0, Buy);
    a.order(0, Buy);
    assert(a.men.size() == 58 && a.teams[0].gold == 0);
    a.leave(1);
    a.join(1);
    a.cleared = 1;
    a.teams[0].king.at = Posts[0];
    a.order(0, Plant);
    for (int i = 0; i < 103; i++)
        a.step();
    assert(a.posts & 1);
    a.men.back().at = Posts[0];
    a.men.back().hp = 0;
    for (int i = 0; i < 45; i++)
        a.step();
    assert(a.men.back().live());
    for (int count : {1, 2, 4})
    {
        Session game;
        for (int i = 0; i < count; i++)
            game.join(i);
        for (int n = 0; n < 14000 && !game.done(8); n++)
        {
            for (int i = 0; i < count; i++)
            {
                auto &k = game.teams[i];
                int g = game.goal();
                if ((g == 1 || g == 4) && i % 2)
                    g++;
                k.move = Sites[g] - k.king.at;
                k.swing = true;
                k.idle = 0;
            }
            game.step();
        }
        std::cout << count << " kings  " << game.cleared << " time " << game.clock << " kills " << game.kills
                  << std::endl;
        assert(game.done(8));
        game.order(0, Restart);
        assert(!game.done(0) && game.teams[count - 1].joined);
    }
}
