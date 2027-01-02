import ludibot from "../assets/ludibot.png";
import type { LudimusProgress } from "../types/post";
import { personDeadline, personRole, personStatus, progressHint } from "./ludimusProgress";
import formStyles from "./PostForm.module.css";
import styles from "./LudimusPanel.module.css";

type Props = {
  progress: LudimusProgress;
  onUseText?: () => void;
};

export default function LudimusPanel({ progress, onUseText }: Props) {
  return (
    <section className={formStyles.card}>
      <div className={styles.header}>
        <img src={ludibot} alt="Ludibot" width={48} height={48} />
        <div>
          <h3 className={formStyles.cardTitleSmall}>Článok z Ludimusu</h3>
          <p className={styles.status}>{progress.status_label}</p>
        </div>
      </div>
      <p className={formStyles.cardDescriptionSmall}>{progressHint[progress.status]}</p>

      {progress.people.length > 0 && (
        <ul className={styles.people}>
          {progress.people.map((person, index) => {
            const deadline = personDeadline(person);

            return (
              <li key={index} className={styles.person}>
                <strong>{person.name}</strong>
                <span>{personRole(person)}</span>
                <span className={styles[person.status]}>
                  {personStatus(person)}
                  {deadline && `, čas má do ${deadline}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {progress.notes.map((note) => <p key={note} className={styles.note}>{note}</p>)}

      {progress.new_text && onUseText && (
        <div className={styles.newText}>
          <p>V Ludimuse je novší text. Tvoje úpravy sme neprepísali.</p>
          <button type="button" className={formStyles.secondaryButton} onClick={onUseText}>
            Nahradiť novým textom
          </button>
        </div>
      )}
    </section>
  );
}
