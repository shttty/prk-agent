export class EncodedFrame<T> {
  readonly value: T;
  readonly started = performance.now();
  readonly text: string;
  readonly size: number;

  constructor(value: T) {
    this.value = value;
    this.text = JSON.stringify(value) + "\n";
    this.size = Buffer.byteLength(this.text);
  }
}
