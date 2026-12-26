import { useState } from 'react'
import { BEHANCE, EMAIL, WHATSAPP, contact as c, enquire } from '../content'
import { useFollow } from '../lib/useFollow'
import s from './Contact.module.css'

const NEW_TAB = { target: '_blank', rel: 'noopener' }

export function Contact() {
  const [image, setImage] = useState<string | null>(null)
  const { area, target } = useFollow<HTMLUListElement, HTMLLIElement>()
  return (
    <section id="contact" className={s.section}>
      <div className={`frame ${s.frame}`}>
        <div className={s.top}>
          <h2 className={s.title}><span className="trim-display">{c.title[0]}</span><span className="trim-display">{c.title[1]}</span></h2>
          <div className={s.intro}>
            <p className={s.status}><i /><span className="trim">{c.status}</span></p>
            <p>{c.intro}</p>
          </div>
        </div>

        <ul ref={area} className={s.table} onPointerLeave={() => setImage(null)}>
          {c.services.map((v) => (
            <li key={v.name} className={s.row} onPointerEnter={() => setImage(v.image)}>
              <h3 className={`trim-display ${s.name}`}>{v.name}</h3>
              <p>{v.text}</p>
              <a className="pill pill-accent" href={enquire(v.subject)} {...NEW_TAB}><span className="trim">Enquire<span className="sr"> about {v.name} (opens in a new tab)</span></span></a>
            </li>
          ))}
          <li ref={target} className={s.photo} data-show={!!image} aria-hidden="true">{image && <img key={image} src={image} alt="" />}</li>
        </ul>

        <footer className={s.footer}>
          <div className={s.links}>
            {WHATSAPP && <a href={`https://wa.me/${WHATSAPP}`} {...NEW_TAB}>WhatsApp +{WHATSAPP}</a>}
            {EMAIL && <a href={`mailto:${EMAIL}`}>{EMAIL}</a>}
            <a href={BEHANCE} {...NEW_TAB}>Behance</a>
          </div>
          <p>{c.footer}</p>
        </footer>
      </div>
    </section>
  )
}
