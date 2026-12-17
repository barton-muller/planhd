package io.github.bartonmuller.planhd

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.Icon
import android.os.Build

// The running timer as an ongoing notification: its task, a live clock that the system keeps ticking, and a Stop button. It follows the
// same data as the widget, so it appears when a timer starts anywhere (the app, the widget, the quick sheet) and goes when it stops.
object TimerNotification {
  private const val CHANNEL = "timer"
  private const val ID = 77

  fun update(ctx: Context) {
    val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
    val running = WidgetStore.model(ctx).running
    if (running == null) { nm.cancel(ID); return }
    if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
    nm.createNotificationChannel(NotificationChannel(CHANNEL, "Running timer", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
    val open = PendingIntent.getActivity(ctx, 3, ctx.packageManager.getLaunchIntentForPackage(ctx.packageName), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val stop = PendingIntent.getBroadcast(ctx, 4, Intent(ctx, ActionReceiver::class.java).setAction(TodayWidget.ACTION_STOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    // On a locked screen only a generic line shows; the task name appears once the phone is unlocked.
    val generic = Notification.Builder(ctx, CHANNEL).setSmallIcon(R.drawable.ic_notify).setContentTitle("PlanHD timer").setUsesChronometer(true).setWhen(running.start).setShowWhen(true).build()
    val n = Notification.Builder(ctx, CHANNEL)
      .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(generic)
      .setSmallIcon(R.drawable.ic_notify)
      .setContentTitle(running.desc.ifBlank { "Working" })
      .setContentText("PlanHD timer")
      .setUsesChronometer(true).setWhen(running.start).setShowWhen(true)
      .setOngoing(true).setOnlyAlertOnce(true)
      .setColor(flexoki(running.color))
      .setContentIntent(open)
      .addAction(Notification.Action.Builder(Icon.createWithResource(ctx, R.drawable.ic_stop), "Stop", stop).build())
      .build()
    nm.notify(ID, n)
  }
}
