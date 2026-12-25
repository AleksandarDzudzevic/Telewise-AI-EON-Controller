// The remote can append text and delete backwards. Keep the common prefix
// and replace only the changed suffix, even for paste and autocorrection.
export function editSuffix(previous: string, next: string) {
  const a = Array.from(previous),
    b = Array.from(next)
  let prefix = 0
  while (prefix < a.length && a[prefix] === b[prefix]) prefix++
  return { deletes: a.length - prefix, insert: b.slice(prefix).join('') }
}

export function liveEditor(
  key: (id: number) => void,
  text: (value: string) => void,
) {
  let sent = '',
    wanted = '',
    submit = false
  let timer: ReturnType<typeof setTimeout> | undefined
  function step() {
    timer = undefined
    const { deletes, insert } = editSuffix(sent, wanted)
    if (deletes) {
      key(67)
      sent = Array.from(sent).slice(0, -1).join('')
    } else if (insert) {
      text(insert)
      sent = wanted
    } else {
      if (submit) key(66)
      submit = false
      return
    }
    timer = setTimeout(step, 35)
  }
  return {
    change(value: string) {
      wanted = value
      submit = false
      if (!timer) step()
    },
    eraseTV() {
      if (!sent && !wanted) key(67)
    },
    search() {
      submit = true
      if (!timer) step()
    },
    cancel() {
      clearTimeout(timer)
      timer = undefined
      sent = wanted = ''
      submit = false
    },
  }
}
