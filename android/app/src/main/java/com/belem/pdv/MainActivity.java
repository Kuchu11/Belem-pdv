package com.belem.pdv;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImpressoraBluetoothPlugin.class);

        super.onCreate(savedInstanceState);
    }
}