/** Renders the journal body format: blank-line separated paragraphs; "## " starts a heading. */
export function ArticleBody({ body }: { body: string }) {
  const blocks = body.replace(/\r\n/g, "\n").split(/\n{2,}/).map(block => block.trim()).filter(Boolean);
  return <>{blocks.map((block, index) => block.startsWith("## ")
    ? <h2 key={index} className="font-title text-title-lg pt-gutter-sm">{block.slice(3)}</h2>
    : <p key={index} className="font-body text-body-lg whitespace-pre-line">{block}</p>)}</>;
}
