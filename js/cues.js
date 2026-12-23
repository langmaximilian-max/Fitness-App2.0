// ════════════════════════════════════════════════════════════════════════════
// STRENGTHIQ — ITERATION 4: SCHNELLE ÜBUNGS-CUES & TECHNIK-CHECKLISTE
// Deckt alle 185 integrierten Übungen + smarte Fallbacks für eigene Übungen ab.
// ════════════════════════════════════════════════════════════════════════════

const _CUE_GROUPS = {
  // ── BRUST ──────────────────────────────────────────────────────────────────
  bench_barbell: {
    setup: [
      'Schulterblätter fest nach hinten-unten auf die Bank ziehen (leichte Brücke).',
      'Füße stabil am Boden verankern, Gesäß bleibt durchgehend auf der Bank.',
      'Stange etwas breiter als schulterbreit greifen, Handgelenke neutral halten.'
    ],
    execution: [
      'Stange kontrolliert (2–3 s) zur unteren Brust absenken, Ellbogen ca. 45° angewinkelt.',
      'Kurzer Kontakt auf der Brust ohne Abprallen, dann explosiv leicht bogenförmig nach oben drücken.',
      'Oben Brust aktiv anspannen, Schultern bleiben auf der Bank fixiert.'
    ],
    mistakes: [
      'Ellbogen im 90°-Winkel nach außen ausstellen (Schulterbelastung).',
      'Stange auf der Brust abfedern lassen oder Gesäß abheben.',
      'Handgelenke stark nach hinten abknicken.'
    ]
  },
  incline_press: {
    setup: [
      'Bank auf 30–45° einstellen (zu steil verlagert den Fokus stark auf die Schultern).',
      'Schulterblätter retrahieren und tief in das Polster drücken, Brust raus.',
      'Füße fest am Boden für maximale Rumpfstabilität.'
    ],
    execution: [
      'Gewicht kontrolliert Richtung oberes Brustbein absenken, Ellbogen leicht nach vorne-unten.',
      'In der Dehnung kurz kontrollieren und sauber nach oben über die obere Brust drücken.'
    ],
    mistakes: [
      'Bankwinkel über 45° wählen und dadurch primär die vordere Schulter trainieren.',
      'Schultern beim Hochdrücken nach vorne aus dem Polster schieben.'
    ]
  },
  bench_db: {
    setup: [
      'Kurzhanteln über die Oberschenkel sicher in Startposition bringen.',
      'Schulterblätter zusammenziehen, leichte natürliche Lendenbrücke halten.'
    ],
    execution: [
      'Hanteln kontrolliert neben die Brust absenken (ca. 45° Armwinkel) bis zur spürbaren Brustdehnung.',
      'Auf einer leichten Bogenbahn nach oben drücken, ohne die Hanteln oben zusammenzuknallen.'
    ],
    mistakes: [
      'Zu flache Bewegungsamplitude (halbe Wiederholungen).',
      'Hanteln unkontrolliert nach innen schlagen oder Schultern nach vorne ziehen.'
    ]
  },
  decline_press: {
    setup: [
      'Beine sicher in den Polstern einhaken, Schulterblätter fest fixieren.',
      'Griff etwas breiter als schulterbreit, Stange/Hanteln sauber ausheben.'
    ],
    execution: [
      'Kontrolliert zur unteren Brust absenken, Ellbogen ca. 45° geführt.',
      'Stabil und ohne Schwung senkrecht nach oben drücken.'
    ],
    mistakes: [
      'Gewicht zu hoch Richtung Hals absenken.',
      'Schwung aus der Hüfte oder Abprallen auf dem Brustkorb.'
    ]
  },
  chest_fly: {
    setup: [
      'Schulterblätter leicht nach hinten ziehen, Brust angehoben halten.',
      'Ellbogen über die gesamte Bewegung leicht gebeugt (ca. 15–20°) fixieren.'
    ],
    execution: [
      'Arme weit bogenförmig öffnen bis zur sauberen Dehnung in der Brust.',
      'Arme wie beim Umarmen eines Baums zusammenführen und Brust 1 Sekunde anspannen.'
    ],
    mistakes: [
      'Aus der Fliegenden eine Drückbewegung machen (Ellbogen stark beugen).',
      'Schultern nach vorne einrollen oder zu tief absenken (Schulterkapsel-Stress).'
    ]
  },
  chest_machine: {
    setup: [
      'Sitzhöhe so einstellen, dass die Griffe auf Höhe der mittleren Brust liegen.',
      'Rücken und Schulterblätter fest ans Polster drücken, Füße stabil am Boden.'
    ],
    execution: [
      'Griffe kontrolliert nach vorne drücken, ohne die Ellbogen komplett durchzustrecken.',
      'Langsam (2–3 s) zurückführen, bis eine deutliche Brustdehnung entsteht.'
    ],
    mistakes: [
      'Sitz zu hoch oder zu tief einstellen (Schulter übernimmt).',
      'Gewichtsblock zwischen den Wiederholungen hart aufsetzen lassen.'
    ]
  },
  dips_chest: {
    setup: [
      'Stabile Stützposition an den Holmen, Schultern aktiv nach unten drücken (nicht einsinken).',
      'Oberkörper leicht (15–25°) nach vorne lehnen für Brustfokus.'
    ],
    execution: [
      'Kontrolliert absenken bis Oberarme mindestens parallel zum Boden sind.',
      'Kraftvoll nach oben drücken, ohne im oberen Punkt die Schultern hochzuziehen.'
    ],
    mistakes: [
      'Zu tief absinken, wenn die Schultermobilität es nicht zulässt.',
      'Mit den Beinen schwingen oder Schultern nach vorne einrunden.'
    ]
  },
  pushup: {
    setup: [
      'Hände etwas breiter als schulterbreit unter der Brust platzieren, Finger leicht gespreizt.',
      'Körper bildet eine gerade Linie von Kopf bis Ferse — Bauch und Gesäß fest anspannen.'
    ],
    execution: [
      'Ellbogen im 45°-Winkel nach hinten-außen führen, Brust fast bis zum Boden absenken.',
      'Gleichmäßig und kontrolliert zurück in die Streckung drücken.'
    ],
    mistakes: [
      'Hüfte durchhängen lassen oder Gesäß zu hoch strecken.',
      'Kopf nach unten fallen lassen oder nur halbe Tiefe nutzen.'
    ]
  },
  floor_press: {
    setup: [
      'Rücken flach auf den Boden legen, Knie angewinkelt oder Beine gestreckt.',
      'Schulterblätter zusammenziehen, Stange sicher aus dem Rack heben.'
    ],
    execution: [
      'Kontrolliert absenken bis die Oberarme sanft den Boden berühren (kurzer Stopp).',
      'Ohne Schwung explosiv nach oben drücken — ideal für Lockout-Kraft.'
    ],
    mistakes: [
      'Ellbogen hart auf den Boden knallen lassen.',
      'Spannung im unteren Punkt komplett verlieren.'
    ]
  },
  landmine_svend: {
    setup: [
      'Stabiler Stand, Rumpf fest angespannt, Brust aufrecht.',
      'Gewicht/Scheibe mittig vor der Brust positionieren, Schultern tief.'
    ],
    execution: [
      'Kontrolliert nach vorne/schräg oben drücken und Brust durchgehend aktiv zusammenpressen.',
      'Langsam zurückführen und Spannung in der Brust halten.'
    ],
    mistakes: [
      'Ins Hohlkreuz ausweichen oder mit Schwung aus den Beinen stoßen.',
      'Schultern zu den Ohren hochziehen.'
    ]
  },

  // ── TRIZEPS ────────────────────────────────────────────────────────────────
  triceps_pushdown: {
    setup: [
      'Aufrechter Stand mit leichter Vorlage, Oberarme eng am Oberkörper fixiert.',
      'Schultern nach unten ziehen, Handgelenke gerade halten.'
    ],
    execution: [
      'Unterarme kontrolliert bis zur vollständigen Streckung nach unten drücken (Seil unten leicht auseinanderziehen).',
      'Langsam bis ca. 90° Ellbogenwinkel zurückführen — Oberarme bewegen sich nicht mit.'
    ],
    mistakes: [
      'Mit dem Oberkörper nach vorne wippen und Gewicht nach unten „drücken“.',
      'Ellbogen nach vorne wandern lassen oder Schwung aus der Schulter nutzen.'
    ]
  },
  triceps_overhead: {
    setup: [
      'Stabiler Stand oder Sitz, Rumpf fest anspannen (kein Hohlkreuz).',
      'Oberarme nah am Kopf ausrichten, Ellbogen zeigen möglichst nach vorne/oben.'
    ],
    execution: [
      'Gewicht kontrolliert tief hinter den Kopf absenken (starke Dehnung des langen Trizepskopfes).',
      'Aus dem Ellbogen sauber nach oben strecken, Oberarme bleiben ruhig.'
    ],
    mistakes: [
      'Ellbogen stark nach außen aufklappen.',
      'Ins Hohlkreuz fallen, um das Gewicht hochzudrücken.'
    ]
  },
  skull_crusher: {
    setup: [
      'Flach auf die Bank legen, Füße stabil am Boden, Arme leicht nach hinten geneigt (ca. 10–15°).',
      'Griff schulterbreit oder leicht enger, Handgelenke stabil.'
    ],
    execution: [
      'Gewicht kontrolliert Richtung Stirn oder knapp hinter den Kopf absenken.',
      'Oberarme bleiben fixiert; Unterarme sauber in die Streckung drücken.'
    ],
    mistakes: [
      'Ellbogen nach außen spreizen oder Oberarme stark mitschwingen.',
      'Gewicht zu schnell Richtung Stirn fallen lassen.'
    ]
  },
  close_grip_triceps: {
    setup: [
      'Hände etwa schulterbreit (nicht extrem eng, um Handgelenke zu schonen).',
      'Schulterblätter fixieren, Ellbogen eng am Oberkörper führen.'
    ],
    execution: [
      'Kontrolliert zur unteren Brust absenken, Ellbogen nah an den Rippen.',
      'Kraftvoll nach oben drücken mit Fokus auf vollständige Ellbogenstreckung.'
    ],
    mistakes: [
      'Zu enger Griff (Handgelenks- und Ellbogenschmerz).',
      'Ellbogen wie beim breiten Bankdrücken nach außen stellen.'
    ]
  },
  triceps_kickback: {
    setup: [
      'Oberkörper fast parallel zum Boden vorbeugen, Rücken gerade, Oberarm parallel zum Rumpf fixieren.'
    ],
    execution: [
      'Unterarm nach hinten bis zur kompletten Streckung führen und Trizeps oben 1 s stark anspannen.',
      'Kontrolliert bis 90° zurückführen ohne zu schwingen.'
    ],
    mistakes: [
      'Gewicht nach hinten schwingen statt sauber zu strecken.',
      'Oberarm absinken lassen.'
    ]
  },

  // ── RÜCKEN ─────────────────────────────────────────────────────────────────
  pullup: {
    setup: [
      'Stange sicher greifen, im aktiven Hang starten (Schultern leicht nach unten ziehen).',
      'Rumpf und Gesäß leicht anspannen, Beine ruhig halten.'
    ],
    execution: [
      'Brust Richtung Stange ziehen, indem du die Ellbogen nach unten-hinten zu den Hüften führst.',
      'Oben kurz halten (Kinn über Stange), dann langsam und voll kontrolliert ablassen.'
    ],
    mistakes: [
      'Schwungholen mit den Beinen (Kipping) oder halbe Wiederholungen.',
      'Schultern im oberen Punkt nach vorne einrollen.'
    ]
  },
  lat_pulldown: {
    setup: [
      'Oberschenkelpolster fest einstellen, aufrechter Sitz mit minimaler Rücklage (10–15°).',
      'Brust anheben, Schultern vor dem Zug aktiv nach unten senken.'
    ],
    execution: [
      'Stange/Griff kontrolliert Richtung oberes Brustbein ziehen, Ellbogen nach unten führen.',
      'Oben voll in die Dehnung zurückführen, ohne die Schultern unkontrolliert ausreißen zu lassen.'
    ],
    mistakes: [
      'Weit nach hinten lehnen und aus dem unteren Rücken reißen.',
      'Stange hinter den Nacken ziehen (unnötiger Schulterstress).'
    ]
  },
  row_barbell: {
    setup: [
      'Hüftbreiter Stand, Knie leicht gebeugt, Oberkörper ca. 35–45° vorbeugen.',
      'Rücken absolut neutral halten, Rumpf fest anspannen (Bracing).'
    ],
    execution: [
      'Stange eng an den Oberschenkeln entlang Richtung Bauchnabel/untere Brust ziehen.',
      'Schulterblätter oben bewusst zusammenführen, dann kontrolliert absenken.'
    ],
    mistakes: [
      'Unteren Rücken einrunden oder Oberkörper stark aufrichten (Schwungholen).',
      'Primär aus dem Bizeps statt über die Ellbogen ziehen.'
    ]
  },
  row_db_cable: {
    setup: [
      'Stabiler Stand/Sitz oder Abstützung auf der Bank, Wirbelsäule neutral, Brust stolz.',
      'Schulter der ziehenden Seite zu Beginn sauber nach vorne in die Dehnung lassen.'
    ],
    execution: [
      'Ellbogen eng am Körper nach hinten Richtung Hüfte ziehen (Lat-Fokus) oder etwas höher (oberer Rücken).',
      'Hinten 1 Sekunde kontrahieren, dann langsam in die volle Dehnung zurückführen.'
    ],
    mistakes: [
      'Oberkörper stark mitrotieren oder aus dem unteren Rücken wippen.',
      'Schulter zum Ohr hochziehen statt nach hinten-unten.'
    ]
  },
  deadlift: {
    setup: [
      'Stange über dem Mittelfuß, Schienbeine nah an der Stange, Füße stabil verankert.',
      'Hüfte nach hinten schieben, Brust anheben, Lats aktivieren („Stange biegen“), tief in den Bauch atmen (Brace).'
    ],
    execution: [
      'Spannung aus der Stange ziehen (Slack raus), dann Beine in den Boden drücken und Hüfte synchron strecken.',
      'Stange durchgehend eng an Schienbeinen und Oberschenkeln führen; oben sauber ohne Überstrecken aufrichten.'
    ],
    mistakes: [
      'Unteren Rücken beim Anheben einrunden oder Stange weg vom Körper ziehen.',
      'Hüfte schießt zuerst hoch (Rücken hebt allein) oder im Lockout überstrecken.'
    ]
  },
  pullover_straight: {
    setup: [
      'Leicht vorgebeugter Stand am Kabelzug, Arme fast gestreckt (minimale Ellbogenbeugung).',
      'Rumpf fest, Schultern nach unten-hinten fixieren.'
    ],
    execution: [
      'Stange/Seil in einem großen Bogen mit gestreckten Armen bis zu den Oberschenkeln ziehen.',
      'Unten Lat stark anspannen, kontrolliert bis zur vollen Dehnung über Kopfhöhe zurückführen.'
    ],
    mistakes: [
      'Ellbogen stark beugen (wird zu Trizepsdrücken).',
      'Mit dem Oberkörper nach unten wippen.'
    ]
  },
  shrug: {
    setup: [
      'Aufrechter Stand, Arme gestreckt, Gewicht sicher greifen (ggf. Zughilfen bei hoher Last).',
      'Blick geradeaus, Nacken neutral.'
    ],
    execution: [
      'Schultern gerade nach oben Richtung Ohren ziehen und oben 1–2 Sekunden halten.',
      'Langsam in die volle Dehnung absenken.'
    ],
    mistakes: [
      'Schultern kreisen lassen (kein Mehrwert, belastet das Gelenk).',
      'Aus den Armen ziehen oder den Kopf nach vorne strecken.'
    ]
  },
  back_extension: {
    setup: [
      'Polster knapp unterhalb der Hüftknochen einstellen, Füße fest verankern.',
      'Wirbelsäule neutral, Hände vor der Brust oder mit Zusatzgewicht.'
    ],
    execution: [
      'Aus der Hüfte kontrolliert nach vorne abklappen (Rücken bleibt gerade).',
      'Über Gesäß und Rückenstrecker bis in eine gerade Linie aufrichten.'
    ],
    mistakes: [
      'Oben stark ins Hohlkreuz überstrecken.',
      'Mit Schwung nach oben reißen.'
    ]
  },

  // ── SCHULTER ───────────────────────────────────────────────────────────────
  ohp_barbell: {
    setup: [
      'Stange auf der vorderen Schulter ablegen, Griff knapp außerhalb der Schultern, Unterarme senkrecht.',
      'Gesäß und Bauch maximal anspannen — kein Hohlkreuz!'
    ],
    execution: [
      'Kopf leicht zurücknehmen und Stange senkrecht nach oben drücken, oben Kopf wieder „durchs Fenster“ schieben.',
      'Kontrolliert zurück auf die vordere Schulter absenken.'
    ],
    mistakes: [
      'Stark ins Hohlkreuz ausweichen (wird zum stehenden Schrägbankdrücken).',
      'Ellbogen hinter der Stange statt leicht davor.'
    ]
  },
  ohp_db_machine: {
    setup: [
      'Bank auf ca. 75–85° (leicht angelehnt) oder aufrechter Stand, Rumpf stabil.',
      'Ellbogen leicht vor der Körperebene (Scapular Plane, ca. 30° nach vorne) statt strikt seitlich.'
    ],
    execution: [
      'Gewicht sauber nach oben drücken, ohne die Schultern unkontrolliert hochzuziehen.',
      'Langsam bis mindestens Ohr-/Kinnhöhe absenken.'
    ],
    mistakes: [
      'Ellbogen komplett seitlich nach außen drücken (Impingement-Risiko).',
      'Gewicht oben zusammenschlagen oder Rücken vom Polster lösen.'
    ]
  },
  lateral_raise: {
    setup: [
      'Aufrechter Stand mit minimaler Vorlage, Rumpf fest, Hanteln/Kabel seitlich oder leicht vor dem Körper.',
      'Ellbogen minimal gebeugt halten, Schultern unten lassen.'
    ],
    execution: [
      'Arme leicht vor der Körperebene (ca. 20–30°) bis auf Schulterhöhe anheben — Ellbogen führen die Bewegung.',
      'Oben kurz kontrollieren, dann langsam (2–3 s) absenken.'
    ],
    mistakes: [
      'Mit Schwung aus Hüfte und Rücken hochwerfen (zu schweres Gewicht).',
      'Trapez hochziehen oder über Schulterhöhe hinausreißen.'
    ]
  },
  rear_delt_facepull: {
    setup: [
      'Kabel auf Gesichtshöhe (oder vorgebeugt mit KH / Reverse Pec Deck), Brust aufrecht, Schultern tief.'
    ],
    execution: [
      'Seil Richtung Stirn/Augen ziehen und dabei aktiv nach außen rotieren (Daumen zeigen nach hinten).',
      'Bei Reverse Flys/Pec Deck Arme weit nach hinten-außen führen; 1 s Kontraktion halten.'
    ],
    mistakes: [
      'Zu schweres Gewicht wählen und aus dem unteren Rücken nach hinten lehnen.',
      'Schultern nach oben ziehen statt hintere Schulter isoliert anzusteuern.'
    ]
  },
  front_raise: {
    setup: [
      'Aufrechter, stabiler Stand, Bauch angespannt, Schultern nach hinten-unten gezogen.'
    ],
    execution: [
      'Arme mit leichter Ellbogenbeugung kontrolliert bis auf Schulterhöhe nach vorne anheben.',
      'Langsam absenken ohne Schwung zu holen.'
    ],
    mistakes: [
      'Oberkörper nach hinten lehnen, um das Gewicht hochzuschwingen.',
      'Deutlich über Schulterhöhe anheben.'
    ]
  },
  upright_row: {
    setup: [
      'Stange etwas breiter als schulterbreit greifen (schulterfreundlicher als ganz eng).',
      'Aufrechter Stand, Rumpf fest.'
    ],
    execution: [
      'Ellbogen nach oben-außen ziehen, Stange eng am Körper bis max. Brusthöhe führen.',
      'Kontrolliert absenken.'
    ],
    mistakes: [
      'Zu eng greifen und Ellbogen extrem hoch über Schulterniveau ziehen (Schulterimpingement).',
      'Schwung aus den Beinen holen.'
    ]
  },

  // ── BIZEPS ─────────────────────────────────────────────────────────────────
  biceps_curl: {
    setup: [
      'Aufrechter Stand oder Sitz, Schultern leicht nach hinten-unten, Oberarme ruhig seitlich am Körper.',
      'Handgelenke gerade halten (nicht einknicken).'
    ],
    execution: [
      'Gewicht sauber bis zur vollen Bizeps-Kontraktion hochcurlen, ohne die Ellbogen nach vorne zu schwingen.',
      'Langsam (2–3 s) bis in die volle Streckung absenken.'
    ],
    mistakes: [
      'Mit dem Oberkörper nach hinten schwingen (Cheating).',
      'Unten nicht voll strecken und damit die beste Dehnungsphase verschenken.'
    ]
  },
  hammer_reverse_curl: {
    setup: [
      'Neutralgriff (Daumen nach oben bei Hammercurls) bzw. Obergriff (Reverse Curls).',
      'Oberarme fest an den Körperseiten fixieren.'
    ],
    execution: [
      'Kontrolliert nach oben beugen (Fokus auf Brachialis & Unterarme), oben 1 s anspannen.',
      'Langsam und kontrolliert zurück in die volle Streckung.'
    ],
    mistakes: [
      'Handgelenke abknicken lassen oder Schwung aus den Schultern holen.'
    ]
  },
  incline_preacher_curl: {
    setup: [
      'Schrägbank auf ca. 45° (Incline) bzw. Oberarme voll auf dem Scott-Polster ablegen (Preacher/Spider).',
      'Schultern stabil am Polster halten.'
    ],
    execution: [
      'Maximale Dehnung in der unteren Position sauber kontrollieren (nicht fallen lassen!).',
      'Ohne Schwung hochcurlen und oben intensiv anspannen.'
    ],
    mistakes: [
      'Gewicht im unteren Punkt ruckartig in die Streckung knallen lassen.',
      'Oberkörper vom Polster abheben.'
    ]
  },

  // ── BEINE ──────────────────────────────────────────────────────────────────
  squat_barbell: {
    setup: [
      'Füße ca. schulterbreit, Zehen leicht (10–30°) nach außen gedreht, Stange stabil auf oberem Rücken/Schultern.',
      'Tief in den Bauch atmen und Rumpf maximal anspannen (Bracing), Blick neutral nach vorne-unten.'
    ],
    execution: [
      'Knie und Hüfte gleichzeitig beugen, Knie sauber in Richtung Zehenspitzen schieben.',
      'Kontrolliert bis mindestens parallel (Hüftfalte auf/unter Kniehöhe) absenken und druckvoll über den gesamten Fuß aufstehen.'
    ],
    mistakes: [
      'Knie nach innen kollabieren lassen (Valgus) oder Fersen vom Boden abheben.',
      'Unteren Rücken im tiefsten Punkt stark einrunden (starker Butt Wink) oder zu flach beugen.'
    ]
  },
  leg_press_hack: {
    setup: [
      'Unterer Rücken und Gesäß bleiben während des gesamten Satzes fest am Rückenpolster!',
      'Füße stabil auf der Platte platzieren (tiefer = mehr Quads, höher = mehr Gesäß/Beinbeuger).'
    ],
    execution: [
      'Schlitten so tief wie möglich kontrolliert absenken, ohne dass das Becken vom Polster abhebt.',
      'Kraftvoll nach oben drücken, Knie oben aber nicht komplett durchrasten lassen.'
    ],
    mistakes: [
      'Gesäß im unteren Punkt vom Polster einrollen (Lendenwirbelsäulen-Belastung).',
      'Knie oben durchdrücken oder Hände auf den Knien abstützen.'
    ]
  },
  lunge_split: {
    setup: [
      'Aufrechter Oberkörper (oder leichte Vorlage für mehr Gesäß), stabiler Ausfallschritt, Rumpf fest.',
      'Vorderer Fuß voll belastet (Ferse bleibt am Boden).'
    ],
    execution: [
      'Hinteres Knie kontrolliert Richtung Boden absenken, vorderes Knie läuft stabil über die Zehen.',
      'Über das vordere Bein kraftvoll nach oben drücken.'
    ],
    mistakes: [
      'Zu enge Spur (wie auf einem Seil -> wackelig).',
      'Vorderes Knie knickt nach innen ein oder Ferse hebt ab.'
    ]
  },
  rdl_hinge: {
    setup: [
      'Hüftbreiter Stand, Knie leicht gebeugt (Winkel bleibt über den gesamten Satz nahezu konstant).',
      'Schultern nach hinten-unten ziehen, Lats aktiv, Stange/Hanteln dicht an den Oberschenkeln.'
    ],
    execution: [
      'Hüfte so weit wie möglich nach hinten schieben („Auto-Tür mit dem Po schließen“), Rücken bleibt absolut gerade.',
      'Sobald die maximale Dehnung in den Beinbeugern erreicht ist (meist unterhalb der Knie), Hüfte kraftvoll nach vorne strecken.'
    ],
    mistakes: [
      'Rücken einrunden, um tiefer zu kommen.',
      'Knie stark beugen (wird zur Kniebeuge) oder Stange vom Körper entfernen.'
    ]
  },
  leg_curl: {
    setup: [
      'Drehpunkt der Maschine exakt auf Höhe des Kniegelenks ausrichten, Beinpolster knapp über der Ferse.',
      'Hüfte fest ins Polster drücken (bei Seated: Oberschenkelpolster straff fixieren).'
    ],
    execution: [
      'Fersen kraftvoll Richtung Gesäß beugen und 1 Sekunde in der Endposition halten.',
      'Langsam (2–3 s) in die volle Streckung zurückführen.'
    ],
    mistakes: [
      'Hüfte vom Polster abheben (bei Lying Leg Curl) oder mit Schwung anreißen.'
    ]
  },
  leg_extension: {
    setup: [
      'Rückenpolster so einstellen, dass Kniegelenk auf Höhe der Maschinenachse liegt; Polster knapp über dem Sprunggelenk.',
      'Seitliche Griffe fest halten, Gesäß bleibt auf dem Sitz.'
    ],
    execution: [
      'Beine kontrolliert bis zur vollständigen Streckung ausführen und Quads oben 1 Sekunde anspannen.',
      'Langsam absenken ohne das Gewicht fallen zu lassen.'
    ],
    mistakes: [
      'Gewicht schwunghaft hochkicken oder Gesäß vom Sitz heben.'
    ]
  },
  calves: {
    setup: [
      'Fußballen stabil auf der Kante platzieren, Knie nahezu gestreckt (stehend) bzw. 90° (sitzend).'
    ],
    execution: [
      'Tief in die volle Dehnung absenken und unten 1–2 Sekunden pausieren (Dehnreflex ausschalten!).',
      'Maximal hoch auf die Zehenspitzen drücken und oben 1 Sekunde anspannen.'
    ],
    mistakes: [
      'Schnelles Federn/Wippen aus der Achillessehne statt Muskelarbeit.',
      'Halbe Bewegungsamplitude.'
    ]
  },
  adductor_abductor: {
    setup: [
      'Aufrecht ans Polster lehnen, Griffe sicher halten, Bewegungsumfang sauber einstellen.'
    ],
    execution: [
      'Beine kontrolliert zusammen- bzw. auseinanderführen und am Endpunkt 1 Sekunde halten.',
      'Langsam in die Dehnung zurückkehren.'
    ],
    mistakes: [
      'Gewichtsblock zwischen den Wiederholungen zusammenschlagen lassen oder Schwung holen.'
    ]
  },
  explosive_leg: {
    setup: [
      'Schulterbreiter Stand, stabiler Untergrund, volle Konzentration vor jedem Sprung.'
    ],
    execution: [
      'Kurze Ausholbewegung aus Hüfte und Armen, explosiv abspringen und weich mit leicht gebeugten Knien landen.',
      'Sauber absteigen statt von der Box zu springen.'
    ],
    mistakes: [
      'Hart mit gestreckten Beinen landen oder Knie nach innen fallen lassen.'
    ]
  },

  // ── GESÄẞ ──────────────────────────────────────────────────────────────────
  hip_thrust: {
    setup: [
      'Schulterblätter (unterer Rand) auf die Bankkante legen, Stange/Hantel mit Polster in der Hüftfalte.',
      'Füße so positionieren, dass Schienbeine im oberen Punkt senkrecht stehen, Kinn leicht zur Brust.'
    ],
    execution: [
      'Über die Fersen nach oben drücken bis Oberschenkel und Oberkörper eine gerade Linie bilden.',
      'Oben Becken leicht einrollen (Posterior Pelvic Tilt) und Gesäß 1–2 s maximal anspannen; kontrolliert absenken.'
    ],
    mistakes: [
      'Ins Hohlkreuz überstrecken und Kopf in den Nacken werfen.',
      'Füße zu weit vorne (Beinbeuger) oder zu nah am Po (Quads).'
    ]
  },
  glute_iso: {
    setup: [
      'Rumpf stabil und neutral halten, Becken nicht mitdrehen lassen.',
      'Standbein leicht gebeugt und stabil.'
    ],
    execution: [
      'Bein kontrolliert nach hinten bzw. seitlich-hinten führen, bis das Gesäß maximal kontrahiert.',
      '1 Sekunde halten und langsam zurückführen.'
    ],
    mistakes: [
      'Unteren Rücken ins Hohlkreuz ziehen, um das Bein höher zu schwingen.'
    ]
  },
  kb_swing: {
    setup: [
      'Etwas breiter als hüftbreiter Stand, Kettlebell einen Fuß vor dir am Boden, Rücken gerade.',
      'Lats aktivieren, Hüfte nach hinten schieben (Hinge, kein Squat!).'
    ],
    execution: [
      'Kettlebell nach hinten zwischen die Beine ziehen, dann Hüfte explosiv nach vorne schnellen und Gesäß anspannen.',
      'Arme dienen nur als Seile — die Kraft kommt zu 100 % aus der Hüftstreckung.'
    ],
    mistakes: [
      'Kniebeuge statt Hüftbeuge ausführen oder Gewicht mit den Schultern hochheben.',
      'Oben ins Hohlkreuz nach hinten lehnen.'
    ]
  },

  // ── CORE ───────────────────────────────────────────────────────────────────
  plank_iso: {
    setup: [
      'Ellbogen direkt unter den Schultern, Körper in einer geraden Linie.',
      'Gesäß fest anspannen, Becken leicht nach hinten einrollen (Rippen Richtung Becken ziehen).'
    ],
    execution: [
      'Ruhig und gleichmäßig weiteratmen, während Bauch und Gesäß durchgehend auf Spannung bleiben.'
    ],
    mistakes: [
      'Hüfte durchhängen lassen (Hohlkreuz) oder Gesäß zu hoch strecken.',
      'Luft anhalten.'
    ]
  },
  crunch_flexion: {
    setup: [
      'Unteren Rücken bewusst stabilisieren, Nacken neutral halten (nicht am Kopf ziehen!).'
    ],
    execution: [
      'Wirbelsäule gezielt einrollen — Rippen aktiv Richtung Becken ziehen und beim Kontrahieren ausatmen.',
      'Langsam in die leichte Dehnung zurückführen, ohne die Bauchspannung zu verlieren.'
    ],
    mistakes: [
      'Nur aus dem Hüftbeuger klappen statt die Brustwirbelsäule einzurollen.',
      'Mit den Händen am Nacken reißen.'
    ]
  },
  leg_raise: {
    setup: [
      'Sicherer Halt (hängend oder liegend), Schultern aktiv und stabil, Bauch vor Beginn anspannen.'
    ],
    execution: [
      'Beine kontrolliert anheben und am oberen Punkt bewusst das Becken mit nach oben einrollen.',
      'Langsam absenken ohne ins Hohlkreuz zu fallen oder zu schwingen.'
    ],
    mistakes: [
      'Schwung holen oder nur bis 90° heben (trainiert primär den Hüftbeuger statt die Bauchmuskeln).',
      'Unteren Rücken hohl werden lassen.'
    ]
  },
  anti_rotation: {
    setup: [
      'Schulterbreiter, leicht athletischer Stand, Knie weich, Rumpf fest angespannt.',
      'Gewicht/Kabel auf Brusthöhe zentriert halten.'
    ],
    execution: [
      'Kontrolliert ausführen und jeder unerwünschten Drehung oder Seitneigung des Oberkörpers aktiv widerstehen.',
      'Gleichmäßig atmen, Spannung im gesamten Core halten.'
    ],
    mistakes: [
      'Becken oder Schultern unkontrolliert mitdrehen lassen.',
      'Zu hektisch arbeiten statt Spannung zu halten.'
    ]
  },

  // ── UNTERARM ───────────────────────────────────────────────────────────────
  forearm_curl: {
    setup: [
      'Unterarme stabil auf den Oberschenkeln oder einer Bank ablegen, Handgelenke frei über die Kante.'
    ],
    execution: [
      'Handgelenke über den vollen Bewegungsumfang kontrolliert beugen bzw. strecken.',
      'Am höchsten Punkt kurz anspannen, langsam absenken.'
    ],
    mistakes: [
      'Zu schweres Gewicht und ruckartige Bewegungen (Sehnenreizung).'
    ]
  },
  grip_carry: {
    setup: [
      'Gewichte sicher greifen, Schultern nach hinten-unten ziehen, Brust aufrecht, Rumpf fest.'
    ],
    execution: [
      'Mit kurzen, schnellen, kontrollierten Schritten gehen (oder ruhig hängen) ohne zu schwanken.',
      'Gleichmäßig weiteratmen.'
    ],
    mistakes: [
      'Schultern nach vorne einfallen lassen oder zur Seite kippen.'
    ]
  }
};

// Mapping ALL 185 EX_DB exercises to their tailored cue group + optional exercise-specific cue
const _EX_CUE_MAP = {
  // Brust (21)
  'Bankdrücken': 'bench_barbell',
  'Schrägbankdrücken': 'incline_press',
  'Flachbankdrücken KH': 'bench_db',
  'Schrägbankdrücken KH': 'incline_press',
  'Kurzhantel Fliegende': 'chest_fly',
  'Kabelfliegende': 'chest_fly',
  'Kabel Crossover': 'chest_fly',
  'Schrägbank Kabelfliegende': 'chest_fly',
  'Chest Press Maschine': 'chest_machine',
  'Pec Deck': 'chest_fly',
  'Dips': 'dips_chest',
  'Liegestütze': 'pushup',
  'Smith Bankdrücken': 'bench_barbell',
  'Landmine Press': 'landmine_svend',
  'Decline Bankdrücken': 'decline_press',
  'Decline KH Drücken': 'decline_press',
  'Low Cable Fly': 'chest_fly',
  'High Cable Fly': 'chest_fly',
  'Floor Press': 'floor_press',
  'Chest Dips': 'dips_chest',
  'Svend Press': 'landmine_svend',

  // Trizeps (17)
  'Enge Liegestütze': 'close_grip_triceps',
  'Trizepsdrücken Kabel': 'triceps_pushdown',
  'Skull Crusher': 'skull_crusher',
  'Skull Crusher KH': 'skull_crusher',
  'Trizeps Dips': 'dips_chest',
  'Overhead Extension': 'triceps_overhead',
  'Overhead Extension KH': 'triceps_overhead',
  'Close Grip Bench': 'close_grip_triceps',
  'Kabel Overhead Extension': 'triceps_overhead',
  'Trizeps Kickback': 'triceps_kickback',
  'Trizeps Maschine': 'triceps_pushdown',
  'Kabel Pushdown V-Bar': 'triceps_pushdown',
  'Kabel Pushdown Seil': 'triceps_pushdown',
  'Einarmiges Kabel Pushdown': 'triceps_pushdown',
  'Reverse Grip Pushdown': 'triceps_pushdown',
  'Diamond Liegestütze': 'close_grip_triceps',
  'JM Press': 'skull_crusher',

  // Rücken (30)
  'Klimmzüge': 'pullup',
  'Latzug': 'lat_pulldown',
  'Latzug eng': 'lat_pulldown',
  'Rudern Langhantel': 'row_barbell',
  'Rudern Kurzhantel': 'row_db_cable',
  'Kabelrudern': 'row_db_cable',
  'Kreuzheben': 'deadlift',
  'Sumo Kreuzheben': 'deadlift',
  'Hyperextension': 'back_extension',
  'T-Bar Rudern': 'row_barbell',
  'Seated Row Maschine': 'row_db_cable',
  'Pulldown Maschine': 'lat_pulldown',
  'Straight Arm Pulldown': 'pullover_straight',
  'Einarmiges KH Rudern': 'row_db_cable',
  'Rack Pull': 'deadlift',
  'Meadows Row': 'row_db_cable',
  'Pendlay Row': 'row_barbell',
  'Chest Supported Row': 'row_db_cable',
  'Assisted Klimmzüge': 'pullup',
  'Neutral Grip Klimmzüge': 'pullup',
  'Wide Grip Klimmzüge': 'pullup',
  'Latzug Untergriff': 'lat_pulldown',
  'Latzug Neutral': 'lat_pulldown',
  'High Row Maschine': 'row_db_cable',
  'Low Row Maschine': 'row_db_cable',
  'Shrugs LH': 'shrug',
  'Shrugs KH': 'shrug',
  'Good Morning': 'rdl_hinge',
  'Back Extension': 'back_extension',
  'Kabel Pullover': 'pullover_straight',

  // Schulter (23)
  'Face Pulls': 'rear_delt_facepull',
  'Schulterdrücken': 'ohp_barbell',
  'Schulterdrücken KH': 'ohp_db_machine',
  'Arnold Press': 'ohp_db_machine',
  'Seitheben': 'lateral_raise',
  'Seitheben Kabel': 'lateral_raise',
  'Vorgebeugtes Seitheben': 'rear_delt_facepull',
  'Frontheben': 'front_raise',
  'Frontheben Kabel': 'front_raise',
  'Upright Row': 'upright_row',
  'Schulterdrücken Maschine': 'ohp_db_machine',
  'Seitheben Maschine': 'lateral_raise',
  'Smith Schulterdrücken': 'ohp_barbell',
  'Kurzhantel Frontdrücken': 'ohp_db_machine',
  'Reverse Pec Deck': 'rear_delt_facepull',
  'Band Pull Apart': 'rear_delt_facepull',
  'Plate Raise': 'front_raise',
  'Cuban Press': 'rear_delt_facepull',
  'Bradford Press': 'ohp_barbell',
  'Kabel Seitheben': 'lateral_raise',
  'Face Pull Kabel': 'rear_delt_facepull',
  'Kettlebell Press': 'ohp_db_machine',
  'Landmine Lateral Raise': 'lateral_raise',

  // Bizeps (17)
  'Bizepscurls Langhantel': 'biceps_curl',
  'Bizepscurls Kurzhantel': 'biceps_curl',
  'Hammercurls': 'hammer_reverse_curl',
  'Konzentrationscurls': 'incline_preacher_curl',
  'Kabel Bizepscurl': 'biceps_curl',
  'Schrägbankscurls': 'incline_preacher_curl',
  'Prediger Curl': 'incline_preacher_curl',
  'Reverse Curl': 'hammer_reverse_curl',
  'Curls Maschine': 'incline_preacher_curl',
  'Zottman Curl': 'hammer_reverse_curl',
  'Kabel Curl Einarmig': 'biceps_curl',
  'Spider Curl': 'incline_preacher_curl',
  '21s Curl': 'biceps_curl',
  'Drag Curl': 'biceps_curl',
  'Incline Curl': 'incline_preacher_curl',
  'Chin Ups': 'pullup',
  'Cross Body Curl': 'hammer_reverse_curl',

  // Beine (35)
  'Kniebeugen': 'squat_barbell',
  'Front Squat': 'squat_barbell',
  'Goblet Squat': 'squat_barbell',
  'Hack Squat': 'leg_press_hack',
  'Smith Kniebeugen': 'squat_barbell',
  'Beinpresse': 'leg_press_hack',
  'Ausfallschritte': 'lunge_split',
  'Ausfallschritte KH': 'lunge_split',
  'Bulgarische Kniebeugen': 'lunge_split',
  'Rumänisches Kreuzheben': 'rdl_hinge',
  'Rumänisches KH Kreuzheben': 'rdl_hinge',
  'Beinbeuger': 'leg_curl',
  'Beinstrecker': 'leg_extension',
  'Wadenheben': 'calves',
  'Wadenheben Maschine': 'calves',
  'Beinpresse Wadenheben': 'calves',
  'Step Ups': 'lunge_split',
  'Wall Sit': 'plank_iso',
  'Sumo Squat KH': 'squat_barbell',
  'Split Squat': 'lunge_split',
  'Reverse Lunges': 'lunge_split',
  'Walking Lunges': 'lunge_split',
  'Beinpresse einbeinig': 'leg_press_hack',
  'Nordic Curl': 'leg_curl',
  'Lying Leg Curl': 'leg_curl',
  'Seated Leg Curl': 'leg_curl',
  'Stiff Leg Deadlift': 'rdl_hinge',
  'Leg Extension einbeinig': 'leg_extension',
  'Adduktor Maschine': 'adductor_abductor',
  'Abduktor Maschine': 'adductor_abductor',
  'Sissy Squat': 'squat_barbell',
  'Hack Squat Maschine': 'leg_press_hack',
  'Cable Pull Through': 'rdl_hinge',
  'Pistol Squat': 'lunge_split',
  'Box Jump': 'explosive_leg',

  // Gesäß (14)
  'Hip Thrust': 'hip_thrust',
  'Hip Thrust KH': 'hip_thrust',
  'Donkey Kicks': 'glute_iso',
  'Glute Bridge': 'hip_thrust',
  'Hip Thrust LH': 'hip_thrust',
  'Cable Kickback': 'glute_iso',
  'Frog Pump': 'hip_thrust',
  'Single Leg Glute Bridge': 'hip_thrust',
  'Romanian Deadlift KH': 'rdl_hinge',
  'Hip Abduction Stehend': 'glute_iso',
  'Sumo Kreuzheben KH': 'deadlift',
  '45° Back Extension': 'back_extension',
  'Clamshells': 'glute_iso',
  'Kettlebell Swing': 'kb_swing',

  // Core (23)
  'Plank': 'plank_iso',
  'Seitstütz': 'plank_iso',
  'Crunch': 'crunch_flexion',
  'Crunch Maschine': 'crunch_flexion',
  'Kabelcrunch': 'crunch_flexion',
  'Russian Twist': 'anti_rotation',
  'Beinheben': 'leg_raise',
  'Hängendes Beinheben': 'leg_raise',
  'Ab Rollout': 'plank_iso',
  'Pallof Press': 'anti_rotation',
  'Dragon Flag': 'leg_raise',
  'Sit Ups': 'crunch_flexion',
  'Mountainclimber': 'plank_iso',
  'Hollow Body Hold': 'plank_iso',
  'Reverse Crunch': 'leg_raise',
  'Toes to Bar': 'leg_raise',
  'Dead Bug': 'anti_rotation',
  'Bird Dog': 'anti_rotation',
  'Turkish Get Up': 'anti_rotation',
  'Suitcase Carry': 'grip_carry',
  'Windshield Wiper': 'anti_rotation',
  'L-Sit': 'leg_raise',
  'Kneeling Crunch Kabel': 'crunch_flexion',

  // Unterarm (5)
  'Handgelenkcurl LH': 'forearm_curl',
  'Handgelenkcurl KH': 'forearm_curl',
  'Reverse Handgelenkcurl': 'forearm_curl',
  'Farmer Walks': 'grip_carry',
  'Dead Hang': 'grip_carry'
};

// Build direct EXERCISE_CUES lookup for all 185 built-in exercises
const EXERCISE_CUES = {};
Object.keys(_EX_CUE_MAP).forEach(function(exName) {
  var g = _CUE_GROUPS[_EX_CUE_MAP[exName]];
  if (g) EXERCISE_CUES[exName] = g;
});

// Smart fallback for custom or unrecognized exercises
function getExerciseCues(exName) {
  var name = String(exName || '').trim();
  if (EXERCISE_CUES[name]) {
    return Object.assign({ source: 'exact' }, EXERCISE_CUES[name]);
  }
  var low = name.toLowerCase();
  if (/bank|bench|chest|brust/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.bench_barbell);
  if (/fliegend|fly|pec|crossover/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.chest_fly);
  if (/dip/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.dips_chest);
  if (/liegestütz|push.?up/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.pushup);
  if (/trizeps|pushdown|tricep/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.triceps_pushdown);
  if (/skull|french|stirn/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.skull_crusher);
  if (/klimmzug|pull.?up|chin.?up/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.pullup);
  if (/latzug|pulldown/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.lat_pulldown);
  if (/rudern|row/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.row_db_cable);
  if (/rumän|rdl|stiff|hinge|good morning/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.rdl_hinge);
  if (/kreuzheben|deadlift/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.deadlift);
  if (/seitheben|lateral/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.lateral_raise);
  if (/face pull|reverse|rear delt/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.rear_delt_facepull);
  if (/schulter|shoulder|overhead|press|military|arnold/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.ohp_db_machine);
  if (/hammer|reverse curl/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.hammer_reverse_curl);
  if (/curl|bizeps|bicep/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.biceps_curl);
  if (/kniebeug|squat/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.squat_barbell);
  if (/beinpresse|leg press|hack/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.leg_press_hack);
  if (/ausfall|lunge|split|bulgar|step up/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.lunge_split);
  if (/beinbeuger|leg curl|nordic/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.leg_curl);
  if (/beinstrecker|leg ext/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.leg_extension);
  if (/wade|calf/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.calves);
  if (/hip thrust|glute|bridge/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.hip_thrust);
  if (/plank|stütz|hollow/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.plank_iso);
  if (/crunch|sit.?up|bauch/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.crunch_flexion);
  if (/beinheben|leg raise|toes/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.leg_raise);
  if (/carry|farmer|walk|hang/.test(low)) return Object.assign({ source: 'pattern' }, _CUE_GROUPS.grip_carry);

  // Muscle-group fallback via EX_DB / CUSTOM_EX
  var allEx = typeof getAllExercises === 'function' ? getAllExercises() : (typeof EX_DB !== 'undefined' ? EX_DB : []);
  var found = allEx.find(function(x) { return x && x.n === name; });
  var m = found ? found.m : '';
  var mMap = {
    'Brust': _CUE_GROUPS.bench_db,
    'Rücken': _CUE_GROUPS.row_db_cable,
    'Schulter': _CUE_GROUPS.ohp_db_machine,
    'Bizeps': _CUE_GROUPS.biceps_curl,
    'Trizeps': _CUE_GROUPS.triceps_pushdown,
    'Beine': _CUE_GROUPS.squat_barbell,
    'Gesäß': _CUE_GROUPS.hip_thrust,
    'Core': _CUE_GROUPS.plank_iso,
    'Unterarm': _CUE_GROUPS.forearm_curl
  };
  if (m && mMap[m]) return Object.assign({ source: 'muscle' }, mMap[m]);

  return {
    source: 'general',
    setup: [
      'Stabilen Stand oder Sitz einnehmen, Wirbelsäule neutral halten und Rumpf leicht anspannen.',
      'Bewegungsbahn und Gewicht so wählen, dass volle Kontrolle über jeden Satz möglich ist.'
    ],
    execution: [
      'Exzentrische Phase (Ablassen) kontrolliert in 2–3 Sekunden ausführen.',
      'Zielmuskel bewusst über den vollen Bewegungsumfang anspannen, ohne Schwung zu holen.'
    ],
    mistakes: [
      'Zu hohes Gewicht auf Kosten der Technik und Bewegungsamplitude.',
      'Atem anhalten oder mit Schwung aus dem unteren Rücken kompensieren.'
    ]
  };
}

// ── UI State & Rendering for Collapsible Cues ────────────────────────────────
window._it4OpenCues = window._it4OpenCues || {};

function isCuesOpen(key) {
  return !!window._it4OpenCues[key];
}

function _escCueHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function _buildCuesInnerHTML(exName) {
  var c = getExerciseCues(exName);
  return (
    '<div class="cue-block">' +
      '<div class="cue-sec-title cue-setup"><span>1</span> Setup</div>' +
      '<ul class="cue-list">' + c.setup.map(function(t) { return '<li>' + _escCueHtml(t) + '</li>'; }).join('') + '</ul>' +
    '</div>' +
    '<div class="cue-block">' +
      '<div class="cue-sec-title cue-exec"><span>2</span> Bewegungsablauf</div>' +
      '<ul class="cue-list">' + c.execution.map(function(t) { return '<li>' + _escCueHtml(t) + '</li>'; }).join('') + '</ul>' +
    '</div>' +
    '<div class="cue-block">' +
      '<div class="cue-sec-title cue-err"><span>!</span> Häufige Fehler</div>' +
      '<ul class="cue-list cue-list-err">' + c.mistakes.map(function(t) { return '<li>' + _escCueHtml(t) + '</li>'; }).join('') + '</ul>' +
    '</div>'
  );
}

function renderInlineCuesHTML(key, exName) {
  var open = isCuesOpen(key);
  return (
    '<div class="it4-cues-panel ' + (open ? 'open' : '') + '" id="cues-panel-' + _escCueHtml(key) + '">' +
      '<div class="it4-cues-head">' +
        '<span class="it4-cues-badge">📖 TECHNIK-CHECKLISTE</span>' +
        '<span class="it4-cues-ex">' + _escCueHtml(exName) + '</span>' +
        '<button type="button" class="it4-cues-close" onclick="toggleWorkoutCues(\'' + _escCueHtml(key) + '\',\'' + String(exName || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'") + '\')">✕</button>' +
      '</div>' +
      '<div class="it4-cues-body">' + _buildCuesInnerHTML(exName) + '</div>' +
    '</div>'
  );
}

function toggleWorkoutCues(key, exName) {
  var next = !window._it4OpenCues[key];
  window._it4OpenCues[key] = next;
  var panel = document.getElementById('cues-panel-' + key);
  if (panel) {
    panel.classList.toggle('open', next);
    var btn = document.querySelector('.wm-tool-cues');
    if (btn) btn.classList.toggle('active', next);
  }
}

function _pickerCueId(exName) {
  var h = 0;
  var s = String(exName || '');
  for (var i = 0; i < s.length; i++) { h = ((h << 5) - h) + s.charCodeAt(i); h |= 0; }
  return 'pk-cue-' + Math.abs(h);
}

function renderPickerCuesDrawerHTML(exName) {
  var id = _pickerCueId(exName);
  return '<div class="it4-pk-cue-drawer" id="' + id + '" data-ex="' + _escCueHtml(exName) + '"></div>';
}

function togglePickerCues(exName, btnEl) {
  var id = _pickerCueId(exName);
  var drawer = document.getElementById(id);
  if (!drawer) return;
  var isOpen = drawer.classList.contains('open');
  if (isOpen) {
    drawer.classList.remove('open');
    drawer.innerHTML = '';
    if (btnEl) btnEl.classList.remove('active');
  } else {
    drawer.innerHTML = _buildCuesInnerHTML(exName);
    drawer.classList.add('open');
    if (btnEl) btnEl.classList.add('active');
  }
}
