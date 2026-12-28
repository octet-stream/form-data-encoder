import dedent from "dedent"

/**
 * Removes unnecessary whitespaces from given string and fixes formatting of the resulting string
 * allowing to hand-write multipart/form-data content.
 */
export const formDataFromString = (input: string) =>
  `${dedent(input).replaceAll("\n", "\r\n")}\r\n\r\n`
