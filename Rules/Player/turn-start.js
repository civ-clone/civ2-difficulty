"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = void 0;
const CityBuildRegistry_1 = require("@civ-clone/core-city-build/CityBuildRegistry");
const CityGrowthRegistry_1 = require("@civ-clone/core-city-growth/CityGrowthRegistry");
const CityRegistry_1 = require("@civ-clone/core-city/CityRegistry");
const ClientRegistry_1 = require("@civ-clone/core-client/ClientRegistry");
const GameDifficultyRegistry_1 = require("@civ-clone/core-difficulty/GameDifficultyRegistry");
const RuleRegistry_1 = require("@civ-clone/core-rule/RuleRegistry");
const level_1 = require("../../level");
const Turn_1 = require("@civ-clone/core-turn-based-game/Turn");
const BuildItem_1 = require("@civ-clone/core-city-build/BuildItem");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Priority_1 = require("@civ-clone/core-rule/Priority");
const TurnStart_1 = require("@civ-clone/core-player/Rules/TurnStart");
const Difficulties_1 = require("../../Difficulties");
const isHuman_1 = require("../../isHuman");
// A city keeps the cost of what it's building, and of its next citizen, from when each was started. Civ2 works both out
//  each turn, so a computer player's are worked out again as its turn starts, as the rows taken off late in the game
//  (`lateGame`) can come and go. The food box is even while no rows can come off, for a city that came to it from a
//  person. What it's building isn't then, as asking what it costs takes ids for nothing.
//
// Ahead of `High`, which is when the cities' yields are processed and what they pay for is completed.
const getRules = (cityRegistry = CityRegistry_1.instance, cityBuildRegistry = CityBuildRegistry_1.instance, cityGrowthRegistry = CityGrowthRegistry_1.instance, clientRegistry = ClientRegistry_1.instance, gameDifficultyRegistry = GameDifficultyRegistry_1.instance, ruleRegistry = RuleRegistry_1.instance, turn = Turn_1.instance) => {
    // Whoever leads: the rows go back on when a person no longer does.
    const rowsCanComeOff = () => turn.value() > level_1.SHIELD_ROWS_UNTIL &&
        (0, level_1.levelOf)(gameDifficultyRegistry) > Difficulties_1.Warlord.level();
    return [
        new TurnStart_1.default('civ2-difficulty:player/turn-start/city-costs', new Priority_1.default(900), new Criterion_1.default((player) => !(0, isHuman_1.default)(player, clientRegistry)), new Effect_1.default((player) => cityRegistry.getByPlayer(player).forEach((city) => {
            cityGrowthRegistry
                .getBy('city', city)
                .forEach((cityGrowth) => cityGrowth.setCost());
            if (!rowsCanComeOff()) {
                return;
            }
            cityBuildRegistry
                .getBy('city', city)
                .forEach((cityBuild) => {
                const building = cityBuild.building();
                if (building !== null &&
                    new BuildItem_1.default(building.item(), city, ruleRegistry)
                        .cost()
                        .value() !== cityBuild.cost().value()) {
                    cityBuild.reprice();
                }
            });
        }))),
    ];
};
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=turn-start.js.map