/** Text on the flaps of a departures board. Screen readers get the plain text. */
export function Tiles({ text }: { text: string }) {
  return (
    <span className="tiles">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text.toUpperCase()].map((character, index) => (
          <i key={index} className={/[\s-]/.test(character) ? 'gap' : undefined}>
            {character}
          </i>
        ))}
      </span>
    </span>
  )
}
