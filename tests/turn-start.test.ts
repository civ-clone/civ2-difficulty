import { King, Warlord } from '../Difficulties';
import { foodBoxRows, levelOf } from '../level';
import AIClient from '@civ-clone/core-ai-client/AIClient';
import BuildItem from '@civ-clone/core-city-build/BuildItem';
import City from '@civ-clone/core-city/City';
import CityBuild from '@civ-clone/core-city-build/CityBuild';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import Client from '@civ-clone/core-client/Client';
import Cost from '@civ-clone/core-city-growth/Rules/Cost';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import FoodStorage from '@civ-clone/core-city-growth/Yields/FoodStorage';
import Game from '@civ-clone/core-game/Game';
import { High } from '@civ-clone/core-rule/Priorities';
import Player from '@civ-clone/core-player/Player';
import Rank from '@civ-clone/core-power/Rules/Rank';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import { Build } from '@civ-clone/core-city-build/Rules/Build';
import Buildable from '@civ-clone/core-city-build/Buildable';
import { buildCosts } from '@civ-clone/core-city-build/Rules/BuildCost';
import { expect } from 'chai';
import isHuman from '../isHuman';
import lateGame from '../lib/lateGame';
import { register } from '../registerRules';

class Settlers extends Buildable {}

// civ-clone/web-renderer#2373
describe('what a computer player’s cities pay', (): void => {
  const setUp = (Level: typeof King = King) => {
    const game = new Game(),
      person = new Player(game.rules),
      rival = new Player(game.rules),
      scores = new Map<Player, number>([
        [person, 2],
        [rival, 1],
      ]),
      late = lateGame({
        cityImprovementRegistry: game.cityImprovements,
        clientRegistry: game.clients,
        gameDifficultyRegistry: game.difficulty,
        playerRegistry: game.players,
        playerResearchRegistry: game.playerResearch,
        ruleRegistry: game.rules,
        turn: game.turn,
        wonderRegistry: game.wonders,
      });
    let paidWith: number | null = null;

    game.difficulty.set(Level);
    game.players.register(person, rival);
    game.clients.register(new Client(person), new AIClient(rival));
    game.turn.set(198);
    game.rules.register(
      new Rank(new Effect((player: Player): number => scores.get(player)!)),
      new Build(new Effect((): Criterion => new Criterion(() => true))),
      ...(buildCosts([[Settlers, 30]] as any) as any[]),
      // civ2-city's food box: its rows, for size + 1.
      new Cost(
        new Effect(
          (cityGrowth: CityGrowth): FoodStorage =>
            new FoodStorage(
              (cityGrowth.size() + 1) *
                foodBoxRows(
                  levelOf(game.difficulty),
                  isHuman(cityGrowth.city().player(), game.clients),
                  late()
                )
            )
        )
      ),
      // As the cities' yields are processed, which is when a build is completed.
      new TurnStart(
        new High(),
        new Effect((player: Player): void => {
          const [city] = game.cities.getByPlayer(player);

          paidWith = game.cityBuilds.getByCity(city).cost().value();
        })
      )
    );
    register(game);

    const [ours, theirs] = [person, rival].map((player: Player): CityBuild => {
      const city = new City(player, null as never, '', game.rules),
        cityBuild = new CityBuild(
          city,
          game.availableCityBuildItems,
          game.rules
        );

      game.cities.register(city);
      game.cityBuilds.register(cityBuild);
      game.cityGrowth.register(new CityGrowth(city, game.rules));

      return cityBuild;
    });

    game.availableCityBuildItems.register(Settlers as never);
    [ours, theirs].forEach((cityBuild) => cityBuild.build(Settlers as never));

    return {
      building: (): BuildItem | null => theirs.building(),
      lead: (score: number): void => void scores.set(person, score),
      // The next turn starts for `cityBuild`'s player: what its build is paid with, and its food box.
      next: (cityBuild: CityBuild = theirs): [number | null, number] => {
        game.turn.increment();
        game.rules.process(TurnStart, cityBuild.city().player());

        return [
          paidWith,
          game.cityGrowth.getByCity(cityBuild.city()).cost().value(),
        ];
      },
      ours,
    };
  };

  it('falls late in the game for what they’re already building and their food box, and goes back when the person falls behind', (): void => {
    const { building, lead, next } = setUp();

    // 10 rows at King, on turn 199.
    expect(next()).eql([30, 20]);

    const item = building();

    // 8: the shield rows from turn 200, the food rows from 201.
    expect(next()).eql([24, 20]);
    expect(next()).eql([24, 16]);
    expect(building()!.item()).equal(item!.item());

    lead(0);
    expect(next()).eql([30, 20]);

    // Nothing to change: it isn't priced again.
    const same = building();

    expect(next()).eql([30, 20]);
    expect(building()).equal(same);
  });

  it('stays as it is at Warlord, and for a person', (): void => {
    const warlord = setUp(Warlord),
      before = warlord.next();

    warlord.next();
    expect(warlord.next()).eql(before);

    const { next, ours } = setUp();

    next(ours);
    next(ours);
    expect(next(ours)).eql([30, 20]);
  });
});
