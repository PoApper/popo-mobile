# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# react-native-config는 BuildConfig를 리플렉션으로 읽는다. 이름이 바뀌거나 지워지면 ENV 등 설정값이 비어 버린다.
-keep class com.popomobile.BuildConfig { *; }
