// @ts-nocheck: Fix types later

import assert from "node:assert/strict"
import {readFile} from "node:fs/promises"
import {EOL} from "node:os"
import {Readable} from "node:stream"
import {text} from "node:stream/consumers"
import {suite, test} from "node:test"

import dedent from "dedent"
import {Blob, File, FormData} from "formdata-node"
import {fileFromPath} from "formdata-node/file-from-path"

import {FormDataEncoder} from "#lib/FormDataEncoder.ts"
import {formDataFromString} from "#tests/utils/formDataFromString.ts"
import readLine from "#tests/utils/readLine.ts"
import readStream from "#tests/utils/readStream.ts"
import skip from "#tests/utils/skipIterations.ts"
import skipSync from "#tests/utils/skipIterationsSync.ts"

test("Has boundary string", () => {
  const encoder = new FormDataEncoder(new FormData())

  assert.equal("boundary" in encoder, true)
  assert.equal(typeof encoder.boundary, "string")
})

test("Default boundary starts with a prefix", () => {
  const encoder = new FormDataEncoder(new FormData())

  assert.equal(encoder.boundary.startsWith("form-data-encoder-"), true)
})

test("boundary property is read-only", () => {
  const encoder = new FormDataEncoder(new FormData())

  const {boundary: expected} = encoder

  try {
    // @ts-expect-error Intended use for the test
    encoder.boundary = "some string"
  } catch {
    /* noop */
  }

  assert.equal(encoder.boundary, expected)
})

test("boundary property cannot be deleted", () => {
  const encoder = new FormDataEncoder(new FormData())

  const {boundary: expected} = encoder

  try {
    // @ts-expect-error Intended use for the test
    delete encoder.boundary
  } catch {
    /* noop */
  }

  assert.equal(encoder.boundary, expected)
})

test("Accepts custom boundary as the second argument", () => {
  const expected = "BoundaryString123"

  const encoder = new FormDataEncoder(new FormData(), expected)

  assert.equal(encoder.boundary, expected)
})

test("Has content-type string", () => {
  const encoder = new FormDataEncoder(new FormData())

  assert.equal("contentType" in encoder, true)
  assert.equal(typeof encoder.contentType, "string")
  assert.equal(
    encoder.contentType.startsWith("multipart/form-data; boundary="),
    true
  )
})

test("contentType property is read-only", () => {
  const encoder = new FormDataEncoder(new FormData())

  const {contentType: expected} = encoder

  try {
    // @ts-expect-error Intended use for the test
    encoder.contentType = "application/json"
  } catch {
    /* noop */
  }

  assert.equal(encoder.contentType, expected)
})

test("contentType cannot be deleted", () => {
  const encoder = new FormDataEncoder(new FormData())

  const {contentType: expected} = encoder

  try {
    // @ts-expect-error Intended use for the test
    delete encoder.contentType
  } catch {
    /* noop */
  }

  assert.equal(encoder.contentType, expected)
})

test("Has content-type string with custom boundary string", () => {
  const expected = "BoundaryString123"

  const encoder = new FormDataEncoder(new FormData(), expected)

  assert.equal(encoder.contentType, `multipart/form-data; boundary=${expected}`)
})

test("Encodes multipart/mixed fields and files without Content-Disposition", async () => {
  const form = new FormData()
  const file = new File(["{}"], "data.json", {type: "application/json"})

  form.append("field", "café")
  form.append("file", file)

  const encoder = new FormDataEncoder(form, "example", {
    multipartSubtype: "mixed"
  })
  const expected = [
    "--example",
    "",
    "café",
    "--example",
    "Content-Type: application/json",
    "",
    "{}",
    "--example--",
    "",
    ""
  ].join("\r\n")

  assert.equal(encoder.contentType, "multipart/mixed; boundary=example")
  assert.equal(encoder.headers["Content-Type"], encoder.contentType)
  assert.equal(
    encoder.headers["Content-Length"],
    String(Buffer.byteLength(expected))
  )
  assert.equal([...encoder.parts()][4], file)
  assert.equal(await encoder.text(), expected)
  assert.deepEqual(await encoder.bytes(), new Uint8Array(Buffer.from(expected)))
  assert.equal(await readStream(encoder, true), expected)
})

test("Supports other multipart subtypes with additional headers", async () => {
  const form = new FormData()

  form.append("field", "")
  form.append("file", new File(["abc"], "file"))

  const encoder = new FormDataEncoder(form, {
    multipartSubtype: "alternative",
    enableAdditionalHeaders: true
  })
  const expected = [
    `--${encoder.boundary}`,
    "Content-Length: 0",
    "",
    "",
    `--${encoder.boundary}`,
    "Content-Type: application/octet-stream",
    "Content-Length: 3",
    "",
    "abc",
    `--${encoder.boundary}--`,
    "",
    ""
  ].join("\r\n")

  assert.equal(
    encoder.contentType,
    `multipart/alternative; boundary=${encoder.boundary}`
  )
  assert.equal(encoder.contentLength, String(Buffer.byteLength(expected)))
  assert.equal(await readStream(encoder, true), expected)
})

test("Treats the form-data subtype case-insensitively", async () => {
  const form = new FormData()

  form.append("file", new File(["abc"], "file.txt"))

  const encoder = new FormDataEncoder(form, "example", {
    multipartSubtype: "Form-Data"
  })
  const original = new FormDataEncoder(form, "example")

  assert.equal(encoder.contentType, original.contentType)
  assert.equal(
    await readStream(encoder, true),
    await readStream(original, true)
  )
})

test("Rejects invalid multipart subtype names", () => {
  for (const multipartSubtype of [
    "",
    "multipart/mixed",
    "mixed; boundary=other",
    "mixed\r\nX-Header: value",
    "a".repeat(128)
  ]) {
    assert.throws(
      () => new FormDataEncoder(new FormData(), {multipartSubtype}),
      TypeError
    )
  }
})

test("Has contentLength property", async () => {
  const encoder = new FormDataEncoder(new FormData())

  assert.equal("contentLength" in encoder, true)
  assert.equal(typeof encoder.contentLength, "string")
  assert.equal(
    encoder.contentLength,

    await readStream(encoder).then(({length}) => `${length}`)
  )
})

test("contentLength property is read-only", () => {
  const encoder = new FormDataEncoder(new FormData())

  const {contentLength: expected} = encoder

  try {
    // @ts-expect-error Intended use for the test
    encoder.contentLength = String(Date.now())
  } catch {
    /* noop */
  }

  assert.equal(encoder.contentLength, expected)
})

test("contentLength property cannot be deleted", () => {
  const encoder = new FormDataEncoder(new FormData())

  const {contentLength: expected} = encoder

  try {
    // @ts-expect-error Intended use for the test
    encoder.contentLength = String(Date.now())
  } catch {
    /* noop */
  }

  assert.equal(encoder.contentLength, expected)
})

test("Has correct headers", async () => {
  const encoder = new FormDataEncoder(new FormData())

  assert.deepStrictEqual(
    {...encoder.headers},
    {
      "Content-Type": `multipart/form-data; boundary=${encoder.boundary}`,
      "Content-Length": await readStream(encoder).then(
        ({length}) => `${length}`
      )
    }
  )
})

test("Headers can be accessed by lowercased keys", async () => {
  const encoder = new FormDataEncoder(new FormData())

  assert.equal("content-type" in encoder.headers, true)
  assert.equal(
    encoder.headers["content-type"],

    `multipart/form-data; boundary=${encoder.boundary}`
  )

  assert.equal("content-length" in encoder.headers, true)
  assert.equal(
    encoder.headers["content-length"],

    await readStream(encoder).then(({length}) => `${length}`)
  )
})

test("FormDataEncoder.headers property is read-only", () => {
  const encoder = new FormDataEncoder(new FormData())

  const expected = {...encoder.headers}

  try {
    // @ts-expect-error Intended use for the test
    encoder.headers = {foo: "foo"}
  } catch {
    /* noop */
  }

  assert.deepStrictEqual({...encoder.headers}, expected)
})

test("Content-Type header is read-only", () => {
  const {headers} = new FormDataEncoder(new FormData())

  const expected = headers["Content-Type"]

  try {
    // @ts-expect-error Intended use for the test
    headers["Content-Type"] = "can't override"
  } catch {
    /* noop */
  }

  assert.equal(headers["Content-Type"], expected)
})

test("Content-Length header is read-only", () => {
  const {headers} = new FormDataEncoder(new FormData())

  const expected = headers["Content-Length"]

  try {
    // @ts-expect-error Intended use for the test
    headers["Content-Length"] = "can't override"
  } catch {
    /* noop */
  }

  assert.equal(headers["Content-Length"], expected)
})

test(
  "Does not return Content-Length header " +
    "if FormData has entry without known length",

  () => {
    const form = new FormData()

    form.set("stream", {
      [Symbol.toStringTag]: "File",
      name: "file.txt",
      stream() {}
    })

    const encoder = new FormDataEncoder(form)

    assert.equal("Content-Length" in encoder.headers, false)
  }
)

test("Yields correct footer for empty FormData", async () => {
  const encoder = new FormDataEncoder(new FormData())

  const iterable = readLine(Readable.from(encoder))

  const {value} = await skip(iterable)

  assert.equal(value, `--${encoder.boundary}--`)
})

test("The footer ends with double crlf", async () => {
  const actual = await readStream(new FormDataEncoder(new FormData()), true)

  assert.equal(actual.endsWith("\r\n\r\n"), true)
})

test(".values() yields headers as Uint8Array", () => {
  const form = new FormData()

  form.set("field", "Some value")

  const iterable = new FormDataEncoder(form).values()

  const {value: actual} = skipSync(iterable)

  assert.equal(actual instanceof Uint8Array, true)
})

test(".valeus() yields field as Uint8Array", () => {
  const form = new FormData()

  form.set("field", "Some value")

  const {value: actual} = skipSync(new FormDataEncoder(form).values(), 2)

  assert.equal(actual instanceof Uint8Array, true)
})

test(".valeus() yields field's content", () => {
  const string = "Some value"
  const expected = new TextEncoder().encode(string)

  const form = new FormData()

  form.set("field", string)

  const {value: actual} = skipSync(new FormDataEncoder(form).values(), 2)

  assert.equal(Buffer.from(actual as Uint8Array).equals(expected), true)
})

test(".values() yields a file as is", async () => {
  const file = new File(["File content"], "name.txt")

  const form = new FormData()

  form.set("file", file)

  const {value: actual} = skipSync(new FormDataEncoder(form).values(), 2)

  assert.equal(actual instanceof File, true)
  assert.equal(await (actual as File).text(), await file.text())
})

test("Yields correct headers for a field", async () => {
  const form = new FormData()

  form.set("field", "Some value")

  const iterable = readLine(Readable.from(new FormDataEncoder(form)))

  const {value} = await skip(iterable, 2)

  assert.equal(value, 'Content-Disposition: form-data; name="field"')
})

test("Yields field's content", async () => {
  const expected = "Some value"

  const form = new FormData()

  form.set("field", expected)

  const {value} = await skip(
    readLine(Readable.from(new FormDataEncoder(form))),
    4
  )

  assert.equal(value, expected)
})

test("Yields Content-Disposition header for a File", async () => {
  const form = new FormData()

  form.set("file", new File(["My hovercraft is full of eels"], "file.txt"))

  const {value} = await skip(
    readLine(Readable.from(new FormDataEncoder(form))),
    2
  )

  assert.equal(
    value,
    'Content-Disposition: form-data; name="file"; filename="file.txt"'
  )
})

test("Yields Content-Type header for a File", async () => {
  const form = new FormData()

  form.set(
    "file",
    new File(["My hovercraft is full of eels"], "file.txt", {
      type: "text/plain"
    })
  )

  const {value} = await skip(
    readLine(Readable.from(new FormDataEncoder(form))),
    3
  )

  assert.equal(value, "Content-Type: text/plain")
})

test("File has default Content-Type set to application/octet-stream", async () => {
  const form = new FormData()

  form.set("file", new File(["Some content"], "file"))

  const iterable = readLine(Readable.from(new FormDataEncoder(form)))

  const {value} = await skip(iterable, 3)

  assert.equal(value, "Content-Type: application/octet-stream")
})

test("Yields Content-Length File header when enableAdditionalHeaders option is on", async () => {
  const form = new FormData()
  const file = new File(["Some content"], "file")

  form.set("file", file)

  const iterable = readLine(
    Readable.from(
      new FormDataEncoder(form, {
        enableAdditionalHeaders: true
      })
    )
  )

  const {value} = await skip(iterable, 4)

  assert.equal(value, `Content-Length: ${file.size}`)
})

test("Yields Content-Length header when enableAdditionalHeaders option is on", async () => {
  const form = new FormData()
  const field = "Some value"

  form.set("field", field)

  const iterable = readLine(
    Readable.from(
      new FormDataEncoder(form, {
        enableAdditionalHeaders: true
      })
    )
  )

  const {value} = await skip(iterable, 3)

  assert.equal(value, `Content-Length: ${Buffer.byteLength(field)}`)
})

test(
  "Does not include Content-Length header with enableAdditionalHeaders " +
    "option if entry does not have known length",

  async () => {
    const form = new FormData()

    form.set("stream", {
      [Symbol.toStringTag]: "File",
      name: "file.txt",
      stream() {
        return Readable.from([Buffer.from("foo")])
      }
    })

    const encoder = new FormDataEncoder(form, {
      enableAdditionalHeaders: true
    })

    const iterable = readLine(Readable.from(encoder))

    await skip(iterable, 1)
    const headers: string[] = []
    for await (const chunk of iterable) {
      if (chunk === "") {
        break
      }

      headers.push(chunk.split(":")[0].toLowerCase())
    }

    assert.equal(headers.includes("content-length"), false)
  }
)

test("Yields File's content", async () => {
  const filePath = "license"
  const form = new FormData()

  const expected = await readFile(filePath, "utf-8")

  form.set("license", await fileFromPath(filePath))

  const encoder = new FormDataEncoder(form)
  const iterable = readLine(Readable.from(encoder))

  await skip(iterable, 4)

  const footer = `--${encoder.boundary}--`
  const chunks: string[] = []

  for await (const chunk of iterable) {
    if (chunk !== footer) {
      chunks.push(chunk)
    }
  }

  chunks.pop() // Remove trailing empty line

  // It looks like files on Windows have different EOL when you read them, even though they were created on macOS x)
  assert.equal(chunks.join(EOL), expected)
})

test("Yields every appended field", async () => {
  const expectedDisposition = 'Content-Disposition: form-data; name="field"'

  const form = new FormData()

  form.append("field", "Some string")
  form.append("field", "Some other string")

  const iterable = readLine(Readable.from(new FormDataEncoder(form)))

  const {value: firstFieldDisposition} = await skip(iterable, 2)

  assert.equal(firstFieldDisposition, expectedDisposition)

  const {value: firstFieldContent} = await skip(iterable, 2)

  assert.equal(firstFieldContent, "Some string")

  const {value: secondFieldDisposition} = await skip(iterable, 2)

  assert.equal(secondFieldDisposition, expectedDisposition)

  const {value: secondFieldContent} = await skip(iterable, 2)

  assert.equal(secondFieldContent, "Some other string")
})

test("Yields every appended File", async () => {
  const expectedDisposition = 'Content-Disposition: form-data; name="file"'

  const form = new FormData()

  const firstFile = new File(["Some content"], "file.txt", {type: "text/plain"})
  const secondFile = new File(["Some **content**"], "file.md", {
    type: "text/markdown"
  })

  form.append("file", firstFile)
  form.append("file", secondFile)

  const iterable = readLine(Readable.from(new FormDataEncoder(form)))

  const {value: firstFileDisposition} = await skip(iterable, 2)

  assert.equal(
    firstFileDisposition,
    `${expectedDisposition}; filename="file.txt"`
  )

  const {value: firstFileType} = await skip(iterable)

  assert.equal(firstFileType, "Content-Type: text/plain")

  const {value: firstFileContent} = await skip(iterable, 2)

  assert.equal(firstFileContent, await firstFile.text())

  const {value: secondFileDisposition} = await skip(iterable, 2)

  assert.equal(
    secondFileDisposition,
    `${expectedDisposition}; filename="file.md"`
  )

  const {value: secondFileType} = await skip(iterable)

  assert.equal(secondFileType, "Content-Type: text/markdown")

  const {value: secondFileContent} = await skip(iterable, 2)

  assert.equal(secondFileContent, await secondFile.text())
})

test("Can be read through using Blob", async () => {
  const form = new FormData()

  form.set("field", "Some field")
  form.set("file", await fileFromPath("license", {type: "text/plain"}))

  const encoder = new FormDataEncoder(form)
  const blob = new Blob([...encoder] as unknown[])

  assert.equal(
    Buffer.from(await blob.arrayBuffer()).equals(
      await readStream(Readable.from(encoder))
    ),

    true
  )
})

suite("Form encoder", () => {
  suite("text()", () => {
    test("returns string", async () => {
      const form = new FormData()

      form.set("field", "Some field")

      const encoder = new FormDataEncoder(form)

      assert.equal(typeof (await encoder.text()), "string")
    })

    test("returned string has the size of encoded form", async () => {
      const form = new FormData()

      form.set("field", "Some field")

      const encoder = new FormDataEncoder(form)

      assert.equal(
        `${Buffer.byteLength(await encoder.text())}`,

        encoder.contentLength
      )
    })

    test("consumes multipart-encoded data", async () => {
      const boundary = "test-boundary-string-123"

      const fieldData =
        "I beat Twilight Sparkle and all I got was this lousy t-shirt"

      const expected = `${dedent`
      --${boundary}
      Content-Disposition: form-data; name="field"

      ${fieldData}
      --${boundary}--
    `.replaceAll("\n", "\r\n")}\r\n\r\n`

      const form = new FormData()

      form.set("field", fieldData)

      const encoder = new FormDataEncoder(form, boundary)
      const actual = await encoder.text()

      assert.equal(actual, expected)
    })

    suite("errors", () => {
      test.todo("throws Error when size of the form is unknown")
    })
  })

  suite("textStream()", () => {
    test("returns ReadableStream", () => {
      const form = new FormData()

      form.set("field", "Some field")

      const encoder = new FormDataEncoder(form)

      assert.equal(encoder.textStream() instanceof ReadableStream, true)
    })

    test("consumes multipart-encoded data", async () => {
      const boundary = "test-boundary-string-123"

      const fieldData =
        "I beat Twilight Sparkle and all I got was this lousy t-shirt"

      const expected = formDataFromString(`
        --${boundary}
        Content-Disposition: form-data; name="field"

        ${fieldData}
        --${boundary}--
      `)

      const form = new FormData()

      form.set("field", fieldData)

      const encoder = new FormDataEncoder(form, boundary)
      const actual = (await Array.fromAsync(encoder.textStream())).join("")

      assert.equal(actual, expected)
    })
  })

  suite("arrayBuffer()", () => {
    test("returns ArrayBuffer object", async () => {
      const form = new FormData()

      form.set("field", "Some field")

      const encoder = new FormDataEncoder(form)
      const buffer = await encoder.arrayBuffer()

      assert.equal(buffer instanceof ArrayBuffer, true)
    })

    test("the size of ArrayBuffer matches the size of the form", async () => {
      const form = new FormData()

      form.set("field", "Some field")

      const encoder = new FormDataEncoder(form)
      const buffer = await encoder.arrayBuffer()

      assert.equal(`${buffer.byteLength}`, encoder.contentLength)
    })

    test("consumes multipart-encoded data", async () => {
      const boundary = "test-boundary-string-123"
      const fieldData = "Some field"
      const expected = formDataFromString(`
        --${boundary}
        Content-Disposition: form-data; name="field"

        ${fieldData}
        --${boundary}--
      `)

      const form = new FormData()

      form.set("field", fieldData)

      const encoder = new FormDataEncoder(form, boundary)
      const actual = new TextDecoder().decode(await encoder.arrayBuffer())

      assert.equal(actual, expected)
    })

    suite("errors", () => {
      test.todo("throws Error when size of the form is unknown")
    })
  })

  suite("bytes()", () => {
    test("returns Uint8Array", async () => {
      const form = new FormData()

      form.set("field", "Some field")

      const encoder = new FormDataEncoder(form)
      const view = await encoder.bytes()

      assert.equal(view instanceof Uint8Array, true)
    })

    test("the size of Uint8Array matches the size of the form", async () => {
      const form = new FormData()

      form.set("field", "Some field")

      const encoder = new FormDataEncoder(form)
      const view = await encoder.bytes()

      assert.equal(`${view.byteLength}`, encoder.contentLength)
    })

    suite("errors", () => {
      test.todo("throws Error when size of the form is unknown")
    })
  })

  suite("stream()", () => {
    test("returns ReadableStream", () => {
      const form = new FormData()

      form.set("field", "Some field")

      const encoder = new FormDataEncoder(form)

      assert.equal(encoder.stream() instanceof ReadableStream, true)
    })

    test("consumes multipart-encoded data", async () => {
      const boundary = "test-boundary-string-123"
      const fieldData = "Some field"
      const expected = formDataFromString(`
        --${boundary}
        Content-Disposition: form-data; name="field"

        ${fieldData}
        --${boundary}--
      `)

      const form = new FormData()

      form.set("field", fieldData)

      const encoder = new FormDataEncoder(form, boundary)

      const actual = await text(encoder)

      assert.equal(actual, expected)
    })
  })
})

test("Throws TypeError when the first argument is not a FormData instance", () => {
  // @ts-expect-error Intended use for the test
  const trap = () => new FormDataEncoder({})

  assert.throws(trap, (error: TypeError) => {
    assert.equal(error instanceof TypeError, true)
    assert.equal(
      error.message,

      "Expected first argument to be a FormData instance."
    )

    return true
  })
})

test("Throws TypeError when given boundary is not a string", () => {
  // @ts-expect-error Intended use for the test
  const trap = () => new FormDataEncoder(new FormData(), 42)

  assert.throws(trap, (error: TypeError) => {
    assert.equal(error instanceof TypeError, true)
    assert.equal(
      error.message,

      "Expected boundary argument to be a string."
    )

    return true
  })
})

test("Throws TypeError when options argument is not an object", () => {
  // @ts-expect-error Intended use for the test
  const trap = () => new FormDataEncoder(new FormData(), undefined, "451")

  assert.throws(trap, (error: TypeError) => {
    assert.equal(error instanceof TypeError, true)
    assert.equal(
      error.message,

      "Expected options argument to be an object."
    )

    return true
  })
})
