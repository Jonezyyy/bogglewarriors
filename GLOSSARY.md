# Boggle Warriors

Terms of the word game. The quiz has its own glossary in `docs/smart10/CONTEXT.md`.

## Words

**Dictionary**:
Decides whether a word counts and what its plural is, the same way in every game. Finnish words come from the Sanakirja list, English ones from an online dictionary. "Could not check" is a different answer from "not a word".

## Play with friends

**Room**:
A private game for 2–8 players, found by its code. It lives in the server's memory, so a restart ends it.

**Seat**:
A player's place in a Room. It survives a lost connection and ends when the player leaves, is removed, or the Room ends.
_Avoid_: session, connection
