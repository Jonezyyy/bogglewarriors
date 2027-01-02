# Backups of the scores

`.github/workflows/backup.yml` runs every night. It downloads a copy of `scores.db` from the live server (scores, daily games, play statistics, quiz ratings and reports), checks it, encrypts it and keeps it for 90 days.

## Set up once
In GitHub, under Settings → Secrets and variables → Actions, add:
- `ADMIN_KEY`: the same value as in Railway's variables.
- `BACKUP_PASSPHRASE`: a long random password, at least 20 characters. **Keep it in your password manager too.** GitHub never shows it again, and a copy cannot be opened without it.

Then run it once: Actions → Back up the scores → Run workflow.

## Keep an eye on it
- GitHub emails about a failed run. A run fails if the server does not answer, the key is wrong, the copy is damaged or it has no scores.
- GitHub switches scheduled workflows off after 60 days without activity in a public repository. Switch it back on under Actions.

## Open a copy
Download the artifact from a run under Actions and unzip it. Then:

```
gpg --output scores.db --decrypt scores.db.gpg
```

To look at it without touching the live game, put `scores.db` in an empty folder and start the server on it. This does not work with `npm run dev`, which always uses a throwaway database.

```
SCORES_DB_PATH=/path/to/that/folder node server.js
```

## Restore to the live game
**This overwrites every score saved after the copy was made**, and restarting ends running Play with friends games. These steps have not been tried on the live server.

1. Run the backup workflow first, so the current state is saved too.
2. With the Railway CLI linked to the service, upload the copy to the volume as `/scores.db`:
   `railway volume files upload ./scores.db /scores.db`
   (`railway volume files upload --help` shows how to replace an existing file.)
3. Restart the service straight away, so the server opens the new file.
4. Check the leaderboards in the game.
