import { StarIcon } from "./icons"

export function Reviews() {
  return (
    <main>
      <h1>Reviews</h1>
      <style>{".review .reply { display: none } .review:hover .reply { display: inline-block }"}</style>
      <table>
        <thead>
          <tr>
            <th>Poster</th>
            <th>Rating</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Sunset</td>
            <td>
              <span className="stars">
                <StarIcon />
                <StarIcon />
                <StarIcon />
              </span>
            </td>
          </tr>
        </tbody>
      </table>
      <p className="review">
        Thanks for every review.{" "}
        <button type="button" className="reply">
          Reply
        </button>
      </p>
      <div>
        <p>Sign below</p>
        <canvas className="signature-canvas" width={200} height={60} />
      </div>
    </main>
  )
}
