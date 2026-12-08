# Project-specific ProGuard / R8 rules for CHẠM VIỆC (Capacitor 7)

# Preserve Capacitor core, official plugins, and app activity/bridge classes
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.** { *; }
-keep class com.chamviec.app.** { *; }

# Preserve Capacitor plugin annotations & reflection-invoked plugin methods
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.Permission <methods>;
    @com.getcapacitor.PluginMethod public <methods>;
}
-keep public class * extends com.getcapacitor.Plugin { *; }

# Preserve WebView JavaScript interfaces
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve line numbers for readable stack traces in Play Console
-keepattributes SourceFile,LineNumberTable
