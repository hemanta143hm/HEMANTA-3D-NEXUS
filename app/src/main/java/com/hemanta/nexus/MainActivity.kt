package com.hemanta.nexus

import android.app.Activity
import android.os.Bundle
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebChromeClient
import android.webkit.ValueCallback
import android.webkit.JavascriptInterface
import android.net.Uri
import android.content.Intent
import android.graphics.Color
import android.util.Base64
import android.view.View
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import java.io.IOException

class MainActivity : Activity() {

    private lateinit var studio: WebView
    private lateinit var assetLoader: WebViewAssetLoader

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExportJson: String? = null
    private var pendingRenderPng: ByteArray? = null
    private var pendingAnimationBytes: ByteArray? = null
    private var pendingAnimationMime: String = "application/zip"

    companion object {
        private const val FILE_CHOOSER_REQUEST = 1001
        private const val EXPORT_REQUEST = 1002
        private const val RENDER_EXPORT_REQUEST = 1003
        private const val ANIMATION_EXPORT_REQUEST = 1004
    }

    inner class NexusBridge {

        @JavascriptInterface
        fun saveProjectFile(json: String, filename: String) {
            runOnUiThread {
                pendingExportJson = json

                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                    putExtra(Intent.EXTRA_TITLE, filename)
                }

                try {
                    startActivityForResult(intent, EXPORT_REQUEST)
                } catch (e: Exception) {
                    pendingExportJson = null
                    Toast.makeText(
                        this@MainActivity,
                        "Unable to open save dialog",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }

        @JavascriptInterface
        fun saveRenderImage(dataUrl: String, filename: String) {
            runOnUiThread {
                try {
                    val encoded = dataUrl.substringAfter(",", "")
                    if (encoded.isBlank()) throw IllegalArgumentException("Invalid PNG data")
                    pendingRenderPng = Base64.decode(encoded, Base64.DEFAULT)
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/png"
                        putExtra(Intent.EXTRA_TITLE, filename.substringBeforeLast(".") + ".png")
                    }
                    startActivityForResult(intent, RENDER_EXPORT_REQUEST)
                } catch (e: Exception) {
                    pendingRenderPng = null
                    Toast.makeText(this@MainActivity, "Render export failed: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface
        fun saveAnimationZip(dataUrl: String, filename: String) {
            saveAnimationDocument(dataUrl, filename, "application/zip")
        }

        @JavascriptInterface
        fun saveAnimationVideo(dataUrl: String, filename: String) {
            saveAnimationDocument(dataUrl, filename, "video/webm")
        }

        private fun saveAnimationDocument(dataUrl: String, filename: String, mime: String) {
            runOnUiThread {
                try {
                    val encoded = dataUrl.substringAfter(",", "")
                    if (encoded.isBlank()) throw IllegalArgumentException("Empty animation data")
                    pendingAnimationBytes = Base64.decode(encoded, Base64.DEFAULT)
                    pendingAnimationMime = mime
                    val extension = if (mime == "video/webm") ".webm" else ".zip"
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = mime
                        putExtra(Intent.EXTRA_TITLE, filename.substringBeforeLast(".") + extension)
                    }
                    startActivityForResult(intent, ANIMATION_EXPORT_REQUEST)
                } catch (e: Exception) {
                    pendingAnimationBytes = null
                    Toast.makeText(this@MainActivity, "Animation export failed: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.rgb(9, 11, 16)
        window.navigationBarColor = Color.rgb(9, 11, 16)

        assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler(
                "/assets/",
                WebViewAssetLoader.AssetsPathHandler(this)
            )
            .build()

        studio = WebView(this)
        studio.setBackgroundColor(Color.rgb(9, 11, 16))
        studio.overScrollMode = View.OVER_SCROLL_NEVER

        studio.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = true
        }

        studio.addJavascriptInterface(NexusBridge(), "NexusAndroid")

        studio.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: android.webkit.WebResourceRequest?
            ): android.webkit.WebResourceResponse? {
                return request?.url?.let {
                    assetLoader.shouldInterceptRequest(it)
                }
            }
        }

        studio.webChromeClient = object : WebChromeClient() {

            override fun onShowFileChooser(
                webView: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?
            ): Boolean {

                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback

                return try {
                    val intent = params?.createIntent()
                        ?: Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "*/*"
                        }

                    startActivityForResult(intent, FILE_CHOOSER_REQUEST)
                    true

                } catch (e: Exception) {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = null
                    false
                }
            }
        }

        setContentView(studio)

        studio.loadUrl(
            "https://appassets.androidplatform.net/assets/studio/index.html"
        )
    }

    @Deprecated("Deprecated API retained for WebView compatibility")
    override fun onActivityResult(
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) {
        super.onActivityResult(requestCode, resultCode, data)

        when (requestCode) {

            FILE_CHOOSER_REQUEST -> {
                val results =
                    if (resultCode == Activity.RESULT_OK) {
                        WebChromeClient.FileChooserParams.parseResult(
                            resultCode,
                            data
                        )
                    } else {
                        null
                    }

                filePathCallback?.onReceiveValue(results)
                filePathCallback = null
            }

            EXPORT_REQUEST -> {
                val uri = data?.data
                val json = pendingExportJson
                pendingExportJson = null

                if (resultCode == Activity.RESULT_OK && uri != null && json != null) {
                    try {
                        contentResolver.openOutputStream(uri)?.use { output ->
                            output.write(json.toByteArray(Charsets.UTF_8))
                        } ?: throw IOException("Unable to open destination")

                        Toast.makeText(
                            this,
                            "Project exported successfully",
                            Toast.LENGTH_LONG
                        ).show()

                    } catch (e: Exception) {
                        Toast.makeText(
                            this,
                            "Project export failed: ${e.message}",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }
            }

            RENDER_EXPORT_REQUEST -> {
                val uri = data?.data
                val png = pendingRenderPng
                pendingRenderPng = null
                if (resultCode == Activity.RESULT_OK && uri != null && png != null) {
                    try {
                        contentResolver.openOutputStream(uri)?.use { output ->
                            output.write(png)
                        } ?: throw IOException("Unable to open PNG destination")
                        Toast.makeText(this, "PNG render saved successfully", Toast.LENGTH_LONG).show()
                    } catch (e: Exception) {
                        Toast.makeText(this, "Render save failed: ${e.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }

            ANIMATION_EXPORT_REQUEST -> {
                val uri = data?.data
                val bytes = pendingAnimationBytes
                val mime = pendingAnimationMime
                pendingAnimationBytes = null
                if (resultCode == Activity.RESULT_OK && uri != null && bytes != null) {
                    try {
                        contentResolver.openOutputStream(uri)?.use { output -> output.write(bytes) }
                            ?: throw IOException("Unable to open animation destination")
                        Toast.makeText(this, if (mime == "video/webm") "WebM animation saved" else "PNG frame sequence ZIP saved", Toast.LENGTH_LONG).show()
                    } catch (e: Exception) {
                        Toast.makeText(this, "Animation save failed: ${e.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }
    }

    override fun onDestroy() {
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        pendingExportJson = null
        pendingRenderPng = null
        pendingAnimationBytes = null

        if (::studio.isInitialized) {
            studio.destroy()
        }

        super.onDestroy()
    }
}
