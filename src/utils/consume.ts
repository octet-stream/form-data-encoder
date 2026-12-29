import type {FileLike} from "../FileLike.ts"
import {isAsyncIterable} from "./isAsyncIterable.ts"
import {isReadableStreamFallback} from "./isReadableStreamFallback.ts"

export const MAX_CHUNK_SIZE = 65536 // 64 KiB (same size chrome slice theirs blob into Uint8array's)

export async function* clonePart(
  value: Uint8Array<ArrayBuffer>
): AsyncGenerator<Uint8Array<ArrayBuffer>, void> {
  if (value.byteLength <= MAX_CHUNK_SIZE) {
    yield value

    return
  }

  let offset = 0
  while (offset < value.byteLength) {
    const size = Math.min(value.byteLength - offset, MAX_CHUNK_SIZE)
    const buffer = value.buffer.slice(offset, offset + size)

    offset += buffer.byteLength

    yield new Uint8Array(buffer)
  }
}

/**
 * Reads from ReadableStream using its `reader`.
 * Useful if ReadableStream has no `Symbol.asyncIterator` exposed.
 */
export async function* readStream(
  stream: ReadableStream<Uint8Array<ArrayBuffer>>
): AsyncGenerator<Uint8Array<ArrayBuffer>, void, undefined> {
  const reader = stream.getReader()

  while (true) {
    const {done, value} = await reader.read()

    if (done) {
      break
    }

    yield value
  }
}

export async function* chunkStream(
  stream: AsyncIterable<Uint8Array<ArrayBuffer>>
): AsyncGenerator<Uint8Array<ArrayBuffer>, void> {
  for await (const value of stream) {
    yield* clonePart(value)
  }
}

export const getStreamIterator = (
  source:
    | ReadableStream<Uint8Array<ArrayBuffer>>
    | AsyncIterable<Uint8Array<ArrayBuffer>>
): AsyncIterable<Uint8Array<ArrayBuffer>> => {
  if (isAsyncIterable(source)) {
    return chunkStream(source)
  }

  if (isReadableStreamFallback(source)) {
    return chunkStream(readStream(source))
  }

  // Throw an error otherwise (for example, in case if encountered Node.js Readable stream without Symbol.asyncIterator method)
  throw new TypeError(
    "Unsupported data source: Expected either ReadableStream or async iterable."
  )
}

export async function* consumeFormParts(
  parts: IterableIterator<Uint8Array<ArrayBuffer> | FileLike>,
  clone = false
): AsyncGenerator<Uint8Array<ArrayBuffer>, void, undefined> {
  for (const part of parts) {
    if (ArrayBuffer.isView(part)) {
      if (clone) {
        yield* clonePart(part)
      } else {
        yield part
      }
    } else {
      // @ts-expect-error Fix types later
      yield* getStreamIterator(part.stream())
    }
  }
}
