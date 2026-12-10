package com.serpentarena.game

import org.junit.Assert.assertEquals
import org.junit.Test

class GameConfigTest {
    @Test
    fun versionMatchesReleaseSpec() {
        assertEquals(16, BuildConfig.VERSION_CODE)
        assertEquals("1.1.6", BuildConfig.VERSION_NAME)
    }

    @Test
    fun hotspotPortIsStandard() {
        assertEquals(8765, HotspotServer.DEFAULT_PORT)
    }
}
