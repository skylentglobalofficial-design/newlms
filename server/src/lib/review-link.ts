/** Extract the public GitHub pull request URL without forwarding arbitrary links or query parameters. */
export function pullRequestLink(text: string | null) {
  const match = text?.match(/(?:^|[\s(<\[])https:\/\/github\.com\/([a-z\d-]{1,39})\/([a-z\d._-]{1,100})\/pull\/([1-9]\d*)(?=$|[\s/?#)>\],.!])/i)
  if (!match || match[2] === "." || match[2] === "..") return null
  return { url: "https://github.com/" + match[1] + "/" + match[2] + "/pull/" + match[3], number: match[3] }
}
