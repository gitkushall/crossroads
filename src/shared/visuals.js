// The only door from gameplay to graphics.
// Gameplay calls these; src/graphics/index.js fills them in with provide(). Until then they do nothing,
// so the whole game can also run without a screen.
const nothing = () => {};
export const visuals = {
  mapOpen: () => false, // the chart owns the pointer while selecting a destination
  updateMap: nothing,   // (x, z, heading, the job's destination or null, radar) live island chart
  addCar: nothing,       // (car) a vehicle appears: build its model. car.type, car.paint, car.service
  removeCar: nothing,    // (car) and goes
  addPerson: nothing,    // (person) build a model. person.age, fem, size, eye, uniform, trousers, player
  removePerson: nothing, // (person)
  showPerson: nothing,   // (person, visible) the player is out of sight while driving
  giveBag: nothing,      // (person, shop) they bought something
  toScreen: () => null,  // (x, y, z) -> { x, y, distance, ahead } in screen pixels, for speech bubbles
};
export function provide(made) {
  for (const name in made) { if (!(name in visuals)) throw new Error('Unknown visual: ' + name); visuals[name] = made[name]; }
}
