/** Something the player chose. Tells everyone who depends on it when it changes. */
export class Store {
  #listeners = [];

  /** `save` is called with every new value. */
  constructor(value, save = () => {}) {
    this.value = value;
    this.save = save;
  }

  change(values) {
    this.value = { ...this.value, ...values };
    this.save(this.value);
    this.notify();
  }

  subscribe(listener) {
    this.#listeners.push(listener);
  }

  notify() {
    for (const listener of this.#listeners) listener(this.value);
  }
}
