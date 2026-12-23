package sk.bohosluzby;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.util.Log;
import java.net.HttpURLConnection;
import java.net.URL;

/** Stiahne widget.json, keď je sieť: hneď po pridaní widgetu a potom približne každé 4 hodiny. */
public class Stahovac extends JobService {
    private static final int HNED = 1, STALE = 2;

    static void naplanuj(Context c) {
        JobScheduler s = c.getSystemService(JobScheduler.class); ComponentName k = new ComponentName(c, Stahovac.class);
        if (s.getPendingJob(STALE) == null) s.schedule(new JobInfo.Builder(STALE, k).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(4 * 3600_000L).setPersisted(true).build());
        long vek = System.currentTimeMillis() - Data.pamat(c).getLong("stiahnute", 0);
        if (vek > 3600_000L && s.getPendingJob(HNED) == null) s.schedule(new JobInfo.Builder(HNED, k).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
    }

    @Override public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            boolean ok = false; HttpURLConnection h = null;
            try {
                h = (HttpURLConnection) new URL(Data.ZDROJ + "data/widget.json").openConnection();
                h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setUseCaches(false);
                if (h.getResponseCode() == 200) { Data.uloz(this, Data.text(h.getInputStream())); Data.pamat(this).edit().putLong("stiahnute", System.currentTimeMillis()).apply(); ok = true; }
                else Log.w("Bohosluzby", "HTTP " + h.getResponseCode());
            } catch (Exception e) { Log.w("Bohosluzby", "stiahnutie zlyhalo", e); }
            finally { if (h != null) h.disconnect(); }
            Widget.prekresliVsetky(this);
            jobFinished(p, !ok && p.getJobId() == HNED);
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return true; }
}
