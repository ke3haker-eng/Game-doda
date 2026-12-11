package com.serpentarena.game

import org.junit.Assert.assertEquals
import org.junit.Test

class GameConfigTest {
    @Test
    fun versionMatchesReleaseSpec() {
        assertEquals(26, BuildConfig.VERSION_CODE)
        assertEquals("1.3.3", BuildConfig.VERSION_NAME)
    }

    @Test
    fun hotspotPortIsStandard() {
        assertEquals(8765, HotspotServer.DEFAULT_PORT)
    }
}
