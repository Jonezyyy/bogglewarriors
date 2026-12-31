# Stupid 10 (koodissa ja tiedostonimissä tietovisa)

Smart10-henkinen tietovisa osana Boggle Warriors -sivustoa.

## Sanasto

**Kortti**:
Yksi kysymys ja sen vaihtoehdot, joista kymmenen on kerrallaan pelissä.

**Vaihtoehto**:
Yksi kortin kymmenestä arvattavasta kohdasta, jolla on oma oikea vastauksensa ja lähteensä. Enintään noin 20 merkkiä, jotta se mahtuu laattaan.

**Luonnos**:
Tekoälyn tuottama kortti, jota tarkistava agentti ei ole vielä hyväksynyt. Ei pelattavissa.

**Tarkistettu kortti**:
Kortti, jonka tarkistava agentti on ratkaissut sokkona lähteiden perusteella samoin kuin luonnostelija. Yksikin ero tai puuttuva lähde hylkää koko kortin. Vain nämä ovat pelattavissa.

**Virheilmoitus**:
Pelaajan pelistä tekemä ilmoitus, että kortissa on virhe.

**Peli**:
Pelataan aloittajan valitsemaan pisterajaan (10, 20 tai 30). Peli päättyy sen kierroksen lopussa, jolla jonkun talletetut pisteet yltävät rajaan, tai kun kortit loppuvat. Eniten pisteitä kerännyt voittaa, ja tasapisteissä voitto jaetaan. Yksin pelattaessa tavoite on täyttää raja mahdollisimman harvalla kierroksella.

**Kierros**:
Yhden kortin pelaaminen. Vuoro kiertää vastaus kerrallaan. Jos kaikki vaihtoehdot avataan, mukana olevat tallettavat pisteensä.

**Kierroksen pisteet**:
Oikeista vastauksista kertyneet pisteet, joita ei ole vielä talletettu.

**Vaihto**:
Kortin tilalle nostetaan toinen valituista aihealueista. Onnistuu vain ennen kuin kukaan on vastannut tai passannut.

**Pelattu kortti**:
Saman pelin aiempi kortti, jota voi selata vastauksineen mutta ei pelata uudelleen.

**Passaus**:
Pelaaja tallettaa kierroksen pisteensä ja jää pois loppukierrokselta.

**Putoaminen**:
Väärä vastaus vie kierroksen pisteet ja jättää pelaajan pois loppukierrokselta. Vaihtoehdon oikea vastaus paljastetaan, ja se poistuu pelistä. Kierroksen lopussa paljastetaan loputkin.

**Korttityyppi**:
Tapa, jolla kortin vaihtoehtoihin vastataan:
- *Oikein vai väärin*: etsitään kymmenestä väitteestä todet. Uudessa kortissa on 7 totta ja 5 väärää vaihtoehtoa, ja peli arpoo niistä joka kerta 5–7 totta, jottei määrää voi laskea.
- *Valinta*: kullekin vaihtoehdolle valitaan vastaus kortin yhteisestä listasta. Kun vastaukset ovat nimiä, lista ei saa ratketa päättelemällä: useimmat oikeat vastaukset esiintyvät vain kerran ja mukana on harhautuksia. Pelaaja näkee oikean vastauksen ja enintään seitsemän satunnaista väärää, eikä voi perua listan avattuaan. Kortilla jo paljastunutta vastausta ei tarjota enää, ellei se sovi useaan vaihtoehtoon. Enintään kahdeksan vastauksen lista näytetään aina kokonaan.
- *Järjestys*: kullekin vaihtoehdolle annetaan sen sija.
- *Numero*: kullekin vaihtoehdolle annetaan luku. Käytetään vain, kun tarkan luvun voi kohtuudella tietää. Muuten kortti tehdään järjestyskorttina.

**Aihealue**:
Kortti kuuluu yhteen tai useampaan: Suomi, maantiede, historia, luonto, tiede (myös tekniikka), kulttuuri, musiikki, pop (elokuvat, tv, pelit, sarjakuvat ja netti, ei musiikkia), elokuvat, pelit (video-, lauta- ja korttipelit sekä e-urheilu), autot (myös moottoriurheilu), 90-luku, ruoka ja juoma, kieli ja sanat, myytit ja uskonnot tai urheilu (myös e-urheilu). Aloittaja valitsee ennen peliä, mitkä ovat mukana, vähintään kaksi. Yhteinen kortti tulee peliin enintään kerran, vaikka useampi sen aihealueista olisi valittu. Jokaisessa aihealueessa on vähintään 40 korttia, paitsi kielessä ja sanoissa 30. Korttia, joka vain kyselee vieraan kielen sanojen käännöksiä, ei tehdä (tervehdykset ja vastaavat fraasit käyvät). Englanninkielisessä pelissä (tekstit `tietovisa-en.json`) osa korteista puuttuu, joten kieli ja sanat, ruoka ja juoma sekä myytit ja uskonnot jäävät alle 40. Kullakin on oma taustakuvansa (`images/areas/<tunnus>.svg`), joka näkyy kysymyksen alla vaihtoehtojen takana.

**Johtaja**:
Pelaaja, jolla on eniten talletettuja pisteitä. Merkitään kruunulla. Kierroksen tallettamattomat pisteet eivät vaikuta, eikä johtajaa ole ennen ensimmäistä talletusta.

**Tilasto**:
Nimettömät pelitapahtumat: kortin näyttö, vastaus, passaus, vaihto sekä pelin aloitus ja loppu aihealueineen. Selain tunnistetaan vain satunnaisella tunnisteella. Yhteenvedot näkyvät sivulla `tietovisa-admin.html` (vaatii ylläpitäjän avaimen).

**Arvio**:
Pelaajien antama kortin arvosana 1–5 kierroksen jälkeen. Ennen uusien korttien luonnostelua luetaan arviot (`GET /quiz/ratings`) ja virheilmoitukset (`GET /quiz/reports`): hyvin arvioitujen kaltaisia tehdään lisää ja huonoimpien tyyliä vältetään. Arvosanan 1 saanut kortti voidaan poistaa korttitiedostosta.
