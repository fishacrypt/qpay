// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script} from "forge-std/Script.sol";
import {console2} from "forge-std/console2.sol";
import {QMSTestUSD} from "../src/QMSTestUSD.sol";

contract DeployQMSTestUSD is Script {
    function run() external returns (QMSTestUSD token) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);
        token = new QMSTestUSD();
        vm.stopBroadcast();

        console2.log("QMS Test USD deployed at:", address(token));
        console2.log("Token owner:", token.owner());
        console2.log("Token decimals:", token.decimals());
    }
}